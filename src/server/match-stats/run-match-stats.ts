import {
  HEAD_TO_HEAD_REFRESH_HOURS,
  MATCH_STATS_FINAL_AFTER_HOURS,
  MATCH_STATS_MAX_MATCHES_PER_RUN,
  MATCH_STATS_REQUEST_GAP_MS,
} from "@/config/match-stats";
import type { ListedMatch } from "@/domain/match-stats";
import type { Database } from "@/server/db/client";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import { getStoredMatchStats } from "@/server/db/queries/match-stats";
import { saveMatchStats } from "@/server/db/queries/match-stats-writes";
import { findFixtureFor } from "@/server/match-room/run-match-room";
import type { MatchStatsProvider } from "@/server/providers/types";

const HOUR_MS = 3_600_000;

type Stored = { hasStats: boolean; hasHeadToHead: boolean; updatedAt: Date };
export type PlannedFetch = { externalId: string; fixtureId: string; reason: "stats" | "head-to-head" };

/**
 * Which matches to fetch this run, newest played match first, capped:
 * - a played match with no numbers yet;
 * - a played match whose numbers were taken before they were final (see the config);
 * - the next match, when its head-to-head is missing or a day old.
 */
export function planFetches(
  listed: { match: ListedMatch; fixtureId: string }[],
  stored: Map<string, Stored>,
  now: Date,
  limit = MATCH_STATS_MAX_MATCHES_PER_RUN,
): PlannedFetch[] {
  const plan: PlannedFetch[] = [];
  const played = listed
    .filter(({ match }) => match.finished && match.kickoffAt <= now)
    .sort((a, b) => b.match.kickoffAt.getTime() - a.match.kickoffAt.getTime());
  for (const { match, fixtureId } of played) {
    const copy = stored.get(fixtureId);
    const finalAt = match.kickoffAt.getTime() + MATCH_STATS_FINAL_AFTER_HOURS * HOUR_MS;
    const stale = copy !== undefined && copy.updatedAt.getTime() < finalAt && now.getTime() >= finalAt;
    if (!copy?.hasStats || stale) plan.push({ externalId: match.externalId, fixtureId, reason: "stats" });
  }

  const next = listed
    .filter(({ match }) => !match.finished && match.kickoffAt > now)
    .sort((a, b) => a.match.kickoffAt.getTime() - b.match.kickoffAt.getTime())[0];
  if (next) {
    const copy = stored.get(next.fixtureId);
    const old = copy && now.getTime() - copy.updatedAt.getTime() > HEAD_TO_HEAD_REFRESH_HOURS * HOUR_MS;
    if (!copy?.hasHeadToHead || old) {
      // The next match goes first, so a long backfill never holds up the preview of the next game.
      plan.unshift({ externalId: next.match.externalId, fixtureId: next.fixtureId, reason: "head-to-head" });
    }
  }
  return plan.slice(0, limit);
}

export type MatchStatsRunResult = {
  status: "success" | "failed";
  saved: PlannedFetch[];
  /** Played matches still waiting, for a later run. */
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
}): Promise<MatchStatsRunResult> {
  const { database, provider, scope, now = new Date(), sleep = wait } = deps;
  let listedMatches: ListedMatch[];
  try {
    listedMatches = await provider.listBarcaMatches();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { status: "failed", saved: [], remaining: 0, warnings: [], error: message };
  }

  // Friendlies and cups our data does not cover have no fixture, so they are skipped here.
  const fixtures = await getSeasonMatches(database, scope);
  const listed = listedMatches.flatMap((match) => {
    const fixture = findFixtureFor(match, fixtures);
    return fixture ? [{ match, fixtureId: fixture.id }] : [];
  });
  const stored = await getStoredMatchStats(
    database,
    listed.map(({ fixtureId }) => fixtureId),
  );
  const fullPlan = planFetches(listed, stored, now, Number.POSITIVE_INFINITY);
  const plan = fullPlan.slice(0, MATCH_STATS_MAX_MATCHES_PER_RUN);

  const saved: PlannedFetch[] = [];
  const warnings: string[] = [];
  for (const [index, item] of plan.entries()) {
    if (index > 0) await sleep(MATCH_STATS_REQUEST_GAP_MS);
    try {
      const facts = await provider.getMatchFacts(item.externalId, warnings);
      await saveMatchStats(database, {
        fixtureId: item.fixtureId,
        provider: provider.name,
        externalId: item.externalId,
        stats: facts.stats,
        headToHead: facts.headToHead,
      });
      saved.push(item);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      warnings.push(`Match ${item.externalId}: ${message}`);
    }
  }

  const failedAll = plan.length > 0 && saved.length === 0;
  return {
    status: failedAll ? "failed" : "success",
    saved,
    remaining: fullPlan.length - plan.length,
    warnings,
    ...(failedAll ? { error: "Every match fetch failed" } : {}),
  };
}
