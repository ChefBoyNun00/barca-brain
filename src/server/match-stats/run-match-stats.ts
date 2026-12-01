import {
  HEAD_TO_HEAD_REFRESH_HOURS,
  MATCH_STATS_FINAL_AFTER_HOURS,
  MATCH_STATS_MAX_MATCHES_PER_RUN,
  MATCH_STATS_REQUEST_GAP_MS,
  SCOUTING_MATCHES,
} from "@/config/match-stats";
import type { ListedMatch } from "@/domain/match-stats";
import type { Database } from "@/server/db/client";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import { getStoredMatchStats, getStoredScoutedIds, type StoredStatus } from "@/server/db/queries/match-stats";
import { saveMatchStats, saveScoutedMatch } from "@/server/db/queries/match-stats-writes";
import { findFixtureFor } from "@/server/match-room/run-match-room";
import type { MatchStatsProvider } from "@/server/providers/types";

const HOUR_MS = 3_600_000;

export type PlannedFetch = {
  externalId: string;
  fixtureId: string;
  opponentExternalId: string;
  reason: "report" | "head-to-head";
};

/**
 * Which of Barça's matches to fetch this run:
 * - the next match first, when its head-to-head is missing or a day old;
 * - then played matches newest first: with no report in the current shape, or with one taken
 *   before FotMob's numbers were final.
 */
export function planFetches(
  listed: { match: ListedMatch; fixtureId: string }[],
  stored: Map<string, StoredStatus>,
  now: Date,
): PlannedFetch[] {
  const plan: PlannedFetch[] = [];
  const item = (entry: (typeof listed)[number], reason: PlannedFetch["reason"]): PlannedFetch => ({
    externalId: entry.match.externalId,
    fixtureId: entry.fixtureId,
    opponentExternalId: entry.match.opponent.externalId,
    reason,
  });

  const next = getNextListed(listed.map((entry) => entry.match), now);
  const nextEntry = next ? listed.find((entry) => entry.match === next) : undefined;
  if (nextEntry) {
    const copy = stored.get(nextEntry.fixtureId);
    const old = copy && now.getTime() - copy.updatedAt.getTime() > HEAD_TO_HEAD_REFRESH_HOURS * HOUR_MS;
    // The opponent's id is needed to scout them, so a row stored without it is fetched again.
    if (!copy?.hasHeadToHead || !copy.hasOpponent || old) plan.push(item(nextEntry, "head-to-head"));
  }

  const played = listed
    .filter(({ match }) => match.finished && match.kickoffAt <= now)
    .sort((a, b) => b.match.kickoffAt.getTime() - a.match.kickoffAt.getTime());
  for (const entry of played) {
    const copy = stored.get(entry.fixtureId);
    const finalAt = entry.match.kickoffAt.getTime() + MATCH_STATS_FINAL_AFTER_HOURS * HOUR_MS;
    const early = copy !== undefined && copy.updatedAt.getTime() < finalAt && now.getTime() >= finalAt;
    if (!copy?.hasReport || early) plan.push(item(entry, "report"));
  }
  return plan;
}

/** The first match still to be played. */
export function getNextListed(matches: ListedMatch[], now: Date): ListedMatch | null {
  return (
    matches
      .filter((match) => !match.finished && match.kickoffAt > now)
      .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())[0] ?? null
  );
}

/** The opponent's latest played matches that are not stored yet, newest first. */
export function planScouting(matches: ListedMatch[], stored: Set<string>, now: Date): ListedMatch[] {
  return matches
    .filter((match) => match.finished && match.kickoffAt <= now && match.goalsFor !== null && match.goalsAgainst !== null)
    .sort((a, b) => b.kickoffAt.getTime() - a.kickoffAt.getTime())
    .slice(0, SCOUTING_MATCHES)
    .filter((match) => !stored.has(match.externalId));
}

export type MatchStatsRunResult = {
  status: "success" | "failed";
  saved: PlannedFetch[];
  scouted: string[];
  /** Matches still waiting, for a later run. */
  remaining: number;
  warnings: string[];
  error?: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runMatchStats(deps: {
  database: Database;
  provider: MatchStatsProvider;
  scope: TeamScope;
  now?: Date;
  sleep?: (ms: number) => Promise<unknown>;
  limit?: number;
}): Promise<MatchStatsRunResult> {
  const { database, provider, scope, now = new Date(), sleep = wait, limit = MATCH_STATS_MAX_MATCHES_PER_RUN } = deps;
  let barcaMatches: ListedMatch[];
  try {
    barcaMatches = await provider.listTeamMatches(provider.barcaExternalId);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { status: "failed", saved: [], scouted: [], remaining: 0, warnings: [], error: message };
  }

  // Friendlies and cups our data does not cover have no fixture, so they are skipped here.
  const fixtures = await getSeasonMatches(database, scope);
  const listed = barcaMatches.flatMap((match) => {
    const fixture = findFixtureFor({ kickoffAt: match.kickoffAt, barcaIsHome: match.isHome }, fixtures);
    return fixture ? [{ match, fixtureId: fixture.id }] : [];
  });
  const stored = await getStoredMatchStats(database, listed.map(({ fixtureId }) => fixtureId));
  const fullPlan = planFetches(listed, stored, now);

  const saved: PlannedFetch[] = [];
  const scouted: string[] = [];
  const warnings: string[] = [];
  let attempted = 0;
  let failed = 0;
  const pause = async () => {
    if (attempted > 0) await sleep(MATCH_STATS_REQUEST_GAP_MS);
    attempted += 1;
  };

  for (const item of fullPlan.slice(0, limit)) {
    await pause();
    try {
      const facts = await provider.getMatchFacts(
        { matchExternalId: item.externalId, teamExternalId: provider.barcaExternalId, played: item.reason === "report" },
        warnings,
      );
      await saveMatchStats(database, {
        fixtureId: item.fixtureId,
        provider: provider.name,
        externalId: item.externalId,
        opponentExternalId: item.opponentExternalId,
        report: facts.report,
        headToHead: facts.headToHead,
      });
      saved.push(item);
    } catch (error) {
      failed += 1;
      warnings.push(`Match ${item.externalId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  let remaining = Math.max(0, fullPlan.length - limit);

  // Scouting the next opponent, with whatever is left of this run's allowance.
  const next = getNextListed(barcaMatches, now);
  const room = limit - attempted;
  if (next && next.opponent.externalId && room > 0) {
    const teamId = next.opponent.externalId;
    try {
      const theirMatches = await provider.listTeamMatches(teamId);
      const already = await getStoredScoutedIds(database, theirMatches.map((match) => match.externalId));
      const toScout = planScouting(theirMatches, already, now);
      remaining += Math.max(0, toScout.length - room);
      for (const match of toScout.slice(0, room)) {
        await pause();
        try {
          const facts = await provider.getMatchFacts(
            { matchExternalId: match.externalId, teamExternalId: teamId, played: true },
            warnings,
          );
          if (!facts.report || match.goalsFor === null || match.goalsAgainst === null) {
            warnings.push(`Scouting ${match.externalId}: no report`);
            continue;
          }
          await saveScoutedMatch(database, provider.name, {
            externalId: match.externalId,
            teamExternalId: teamId,
            kickoffAt: match.kickoffAt,
            isHome: match.isHome,
            opponentName: match.opponent.name,
            goalsFor: match.goalsFor,
            goalsAgainst: match.goalsAgainst,
            competition: match.competition,
            report: facts.report,
          });
          scouted.push(match.externalId);
        } catch (error) {
          failed += 1;
          warnings.push(`Scouting ${match.externalId}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    } catch (error) {
      warnings.push(`Scouting ${teamId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const failedAll = attempted > 0 && failed === attempted;
  return {
    status: failedAll ? "failed" : "success",
    saved,
    scouted,
    remaining,
    warnings,
    ...(failedAll ? { error: "Every match fetch failed" } : {}),
  };
}
