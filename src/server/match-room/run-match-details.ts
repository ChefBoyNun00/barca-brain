import { PERSON_NAMES_HE } from "@/config/names-he";
import {
  LINEUP_FROM_MINUTES,
  MATCH_DETAILS_KEEP_REQUESTS,
  MATCH_DETAILS_MAX_PER_RUN,
  MATCH_FINAL_HOURS,
  MATCH_OVER_HOURS,
} from "@/config/highlightly";
import type { SeasonMatch } from "@/domain/home";
import type { Database } from "@/server/db/client";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import { getRoomSaveTimes } from "@/server/db/queries/match-room";
import { saveMatchRoom } from "@/server/db/queries/match-room-writes";
import { getSquadNames } from "@/server/db/queries/news-writes";
import type { MatchDetailsProvider } from "@/server/providers/types";
import { findFixtureFor } from "./run-match-room";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * What a match still needs: its announced lineup, the full story once it is over, or nothing.
 * The full story is fetched twice: soon after the whistle, and once the numbers are final.
 */
export function roomNeeded(kickoffAt: Date, savedAt: Date | null, now: Date): "lineup" | "full" | null {
  const hoursAfter = (time: Date) => (time.getTime() - kickoffAt.getTime()) / HOUR_MS;
  const age = hoursAfter(now);
  const savedAge = savedAt === null ? null : hoursAfter(savedAt);
  if (age * 60 < -LINEUP_FROM_MINUTES) return null;
  if (age < MATCH_OVER_HOURS) return savedAge === null ? "lineup" : null;
  if (savedAge === null || savedAge < MATCH_OVER_HOURS) return "full";
  return age >= MATCH_FINAL_HOURS && savedAge < MATCH_FINAL_HOURS ? "full" : null;
}

export type MatchDetailsResult = {
  status: "success" | "failed";
  saved: { fixtureId: string; externalId: string }[];
  warnings: string[];
  requestsLeft: number | null;
  error?: string;
};

const NEVER_PLAYED: readonly SeasonMatch["status"][] = ["postponed", "cancelled"];

/**
 * Saves lineups, events, numbers and ratings for Barça's matches, newest first. It looks in our own
 * database first, so a run with nothing to do costs no request.
 */
export async function runMatchDetails(deps: {
  database: Database;
  provider: MatchDetailsProvider;
  scope: TeamScope;
  now?: Date;
  maxMatches?: number;
  /** The season list, when the caller already asked for it: saves two requests. */
  listed?: Awaited<ReturnType<MatchDetailsProvider["listBarcaMatches"]>>;
}): Promise<MatchDetailsResult> {
  const { database, provider, scope, now = new Date(), maxMatches = MATCH_DETAILS_MAX_PER_RUN } = deps;
  const saved: MatchDetailsResult["saved"] = [];
  const warnings: string[] = [];
  const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

  const fixtures = await getSeasonMatches(database, scope);
  const savedAt = await getRoomSaveTimes(database, provider.name);
  const wanted = fixtures
    .filter((fixture) => !NEVER_PLAYED.includes(fixture.status))
    .flatMap((fixture) => {
      const need = roomNeeded(fixture.kickoffAt, savedAt.get(fixture.id) ?? null, now);
      return need ? [{ fixture, need }] : [];
    })
    .sort((a, b) => b.fixture.kickoffAt.getTime() - a.fixture.kickoffAt.getTime())
    .slice(0, maxMatches);
  if (wanted.length === 0) return { status: "success", saved, warnings, requestsLeft: null };

  let listed: Awaited<ReturnType<MatchDetailsProvider["listBarcaMatches"]>>;
  try {
    listed = deps.listed ?? (await provider.listBarcaMatches(scope.season));
  } catch (error) {
    return { status: "failed", saved, warnings, requestsLeft: provider.requestsLeft(), error: messageOf(error) };
  }

  // The names fans know first ("Gavi"), then the squad list ("Pablo Gavira").
  const barcaNames = [...Object.keys(PERSON_NAMES_HE), ...(await getSquadNames(database, scope.season))];
  let failures = 0;
  for (const { fixture, need } of wanted) {
    const left = provider.requestsLeft();
    if (need === "full" && left !== null && left < MATCH_DETAILS_KEEP_REQUESTS) {
      warnings.push(`Stopped with ${left} requests left today`);
      break;
    }
    const match = listed.find((candidate) => findFixtureFor(candidate, fixtures)?.id === fixture.id);
    if (!match) {
      warnings.push(`No match found for ${fixture.opponent?.name ?? "unknown"} on ${fixture.kickoffAt.toISOString()}`);
      continue;
    }
    if (need === "full" && !match.finished) continue;
    try {
      const played = need === "full";
      const details = await provider.getMatchRoom({ externalId: match.externalId, played, barcaNames }, warnings);
      if (!details) continue;
      await saveMatchRoom(database, {
        fixtureId: fixture.id,
        provider: provider.name,
        externalId: match.externalId,
        details,
        savedAt: now,
      });
      saved.push({ fixtureId: fixture.id, externalId: match.externalId });
    } catch (error) {
      failures += 1;
      warnings.push(`Match ${match.externalId}: ${messageOf(error)}`);
    }
  }
  return { status: failures > 0 ? "failed" : "success", saved, warnings, requestsLeft: provider.requestsLeft() };
}
