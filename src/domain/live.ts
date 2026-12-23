import { LIVE_STALE_MINUTES } from "@/config/live";
import type { SeasonMatch } from "./home";
import type { MatchRoomDetails } from "./match-room";

// A match while it is being played, independent of the database and any provider.

export const IN_PLAY_PHASES = [
  "first-half",
  "half-time",
  "second-half",
  "extra-time",
  "break",
  "penalties",
  /** Being played, but the source does not say which part. */
  "in-play",
  /** Stopped for now: suspended or interrupted. */
  "paused",
] as const;
export type InPlayPhase = (typeof IN_PLAY_PHASES)[number];

/** `called-off`: it ended with no result (postponed, cancelled, abandoned). */
export const LIVE_PHASES = ["not-started", ...IN_PLAY_PHASES, "finished", "called-off"] as const;
export type LivePhase = (typeof LIVE_PHASES)[number];

export const isInPlay = (phase: LivePhase): phase is InPlayPhase =>
  (IN_PLAY_PHASES as readonly string[]).includes(phase);

export type LastGoal = { player: string; minute: number; addedMinute: number | null; forBarca: boolean };

/** What the live feed last said, told from Barça's side. */
export type LiveRow = {
  phase: LivePhase;
  minute: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  lastGoal: LastGoal | null;
  updatedAt: Date;
};

export type LiveScore = {
  phase: InPlayPhase;
  minute: number | null;
  goalsFor: number;
  goalsAgainst: number;
  lastGoal: LastGoal | null;
  updatedAt: Date;
};

/** One reading of a match from a provider. */
export type FetchedLiveMatch = {
  phase: LivePhase;
  minute: number | null;
  homeGoals: number | null;
  awayGoals: number | null;
  /** The latest goal, only when the listed goals add up to the score. */
  lastGoal: LastGoal | null;
  details: MatchRoomDetails;
};

/**
 * Puts the live feed on top of a fixture. The main source's final result always wins. A live score
 * goes in its own field, never in goalsFor, so nothing that counts results can count a match that
 * is still being played. A reading that has gone stale is dropped rather than shown as live.
 */
export function applyLive(match: SeasonMatch, live: LiveRow | null, now: Date): SeasonMatch {
  if (live === null || live.goalsFor === null || live.goalsAgainst === null) return match;
  if (match.status === "finished" && match.goalsFor !== null && match.goalsAgainst !== null) return match;
  const { phase, goalsFor, goalsAgainst } = live;
  if (phase === "finished") return { ...match, status: "finished", goalsFor, goalsAgainst };
  if (!isInPlay(phase)) return match;
  if (now.getTime() - live.updatedAt.getTime() > LIVE_STALE_MINUTES * 60_000) return match;
  return { ...match, status: "live", live: { ...live, phase, goalsFor, goalsAgainst } };
}
