import { isKickoffTimeKnown } from "@/features/home/format";
import {
  HALF_TIME_CHECK_EVERY_MINUTES,
  LINEUP_CHECK_EVERY_MINUTES,
  LINEUP_CHECK_FROM_MINUTES,
  LIVE_CHECK_EVERY_MINUTES,
  LIVE_EXPECTED_MINUTES,
  LIVE_FROM_MINUTES,
  LIVE_KEEP_REQUESTS,
  LIVE_MAX_FAILURES,
  LIVE_SLOW_CHECK_MINUTES,
  LIVE_UNTIL_MINUTES,
} from "@/config/live";
import { PERSON_NAMES_HE } from "@/config/names-he";
import type { SeasonMatch } from "@/domain/home";
import type { LivePhase } from "@/domain/live";
import type { Database } from "@/server/db/client";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import { getFixtureExternalId, linkExternalId, saveLiveMatch } from "@/server/db/queries/live";
import { getMatchRoom } from "@/server/db/queries/match-room";
import { saveMatchRoom } from "@/server/db/queries/match-room-writes";
import { getSquadNames } from "@/server/db/queries/news-writes";
import { findFixtureFor } from "@/server/match-room/run-match-room";
import type { MatchDetailsProvider } from "@/server/providers/types";

const MINUTE_MS = 60_000;
const minutesSince = (from: Date, to: Date) => (to.getTime() - from.getTime()) / MINUTE_MS;

/** The match this job should be following now: about to start or being played, and not yet over. */
export function matchToFollow(matches: readonly SeasonMatch[], now: Date): SeasonMatch | null {
  return (
    matches.find((match) => {
      if (match.status !== "scheduled" && match.status !== "live") return false;
      if (!isKickoffTimeKnown(match.kickoffAt)) return false;
      const played = minutesSince(match.kickoffAt, now);
      return played >= -LIVE_FROM_MINUTES && played <= LIVE_UNTIL_MINUTES;
    }) ?? null
  );
}

/**
 * Minutes until the next check during a match. Two, as long as today's requests last until the
 * final whistle; stretched when they would not, so the end of a match is never lost to the limit.
 */
export function minutesToNextCheck(input: { phase: LivePhase; played: number; requestsLeft: number | null }): number {
  const { phase, played, requestsLeft } = input;
  const normal = phase === "half-time" ? HALF_TIME_CHECK_EVERY_MINUTES : LIVE_CHECK_EVERY_MINUTES;
  if (requestsLeft === null) return normal;
  const spare = requestsLeft - LIVE_KEEP_REQUESTS;
  if (spare <= 0) return LIVE_SLOW_CHECK_MINUTES;
  // Past the usual length (extra time), plan for another half hour.
  const minutesLeft = Math.max(30, LIVE_EXPECTED_MINUTES - played);
  return Math.min(LIVE_SLOW_CHECK_MINUTES, Math.max(normal, minutesLeft / spare));
}

export type LiveRunResult = {
  status: "nothing-on" | "finished" | "called-off" | "gave-up" | "failed";
  fixtureId: string | null;
  checks: number;
  warnings: string[];
};

/**
 * Follows one match from before kick-off to the final whistle, in one long run. Every reading is
 * saved as it comes, so if the run dies, a fresh one carries on from the database.
 */
export async function runLiveMatch(deps: {
  database: Database;
  provider: MatchDetailsProvider;
  scope: TeamScope;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  /** Called after every step, to send the alerts that became due. Its failure never stops the scores. */
  sendAlerts: () => Promise<void>;
}): Promise<LiveRunResult> {
  const { database, provider, scope, now, sleep, sendAlerts } = deps;
  const warnings: string[] = [];
  const note = (error: unknown) => {
    const text = error instanceof Error ? error.message : String(error);
    if (warnings.at(-1) !== text) warnings.push(text);
  };
  const alerts = () => sendAlerts().catch(note);

  const fixtures = await getSeasonMatches(database, scope, now());
  const fixture = matchToFollow(fixtures, now());
  if (!fixture) return { status: "nothing-on", fixtureId: null, checks: 0, warnings };
  const done = (status: LiveRunResult["status"]) => ({ status, fixtureId: fixture.id, checks, warnings });
  let checks = 0;

  let externalId = await getFixtureExternalId(database, provider.name, fixture.id);
  if (externalId === null) {
    const listed = await provider.listBarcaMatches(scope.season);
    externalId = listed.find((match) => findFixtureFor(match, fixtures)?.id === fixture.id)?.externalId ?? null;
    if (externalId === null) {
      note(`No match found for ${fixture.opponent?.name ?? "unknown"} on ${fixture.kickoffAt.toISOString()}`);
      return done("failed");
    }
    await linkExternalId(database, { entityType: "fixture", provider: provider.name, externalId, internalId: fixture.id });
  }
  const barcaNames = [...Object.keys(PERSON_NAMES_HE), ...(await getSquadNames(database, scope.season))];

  // Before kick-off: the reminder, then the teams as soon as they are named.
  let hasLineup = (await getMatchRoom(database, fixture.id))?.source === provider.name;
  let lastLineupCheck: Date | null = null;
  while (now() < fixture.kickoffAt) {
    const toKickoff = -minutesSince(fixture.kickoffAt, now());
    const lineupDue =
      !hasLineup &&
      toKickoff <= LINEUP_CHECK_FROM_MINUTES &&
      (lastLineupCheck === null || minutesSince(lastLineupCheck, now()) >= LINEUP_CHECK_EVERY_MINUTES - 1);
    if (lineupDue) {
      lastLineupCheck = now();
      try {
        const details = await provider.getMatchRoom({ externalId, played: false, barcaNames }, warnings);
        if (details) {
          await saveMatchRoom(database, { fixtureId: fixture.id, provider: provider.name, externalId, details, savedAt: now() });
          hasLineup = true;
        }
      } catch (error) {
        note(error);
      }
    }
    await alerts();
    await sleep(Math.max(1_000, Math.min(5, toKickoff) * MINUTE_MS));
  }

  let failures = 0;
  let phase: LivePhase = "not-started";
  while (minutesSince(fixture.kickoffAt, now()) <= LIVE_UNTIL_MINUTES) {
    try {
      const live = await provider.getLiveMatch({ externalId, barcaNames }, warnings);
      checks += 1;
      await saveLiveMatch(database, { fixtureId: fixture.id, provider: provider.name, externalId, live, at: now() });
      phase = live.phase;
      failures = 0;
    } catch (error) {
      note(error);
      failures += 1;
      if (failures >= LIVE_MAX_FAILURES) return done("failed");
    }
    await alerts();
    if (phase === "finished") return done("finished");
    if (phase === "called-off") return done("called-off");
    const wait = minutesToNextCheck({
      phase,
      played: minutesSince(fixture.kickoffAt, now()),
      requestsLeft: provider.requestsLeft(),
    });
    await sleep(wait * MINUTE_MS);
  }
  return done("gave-up");
}
