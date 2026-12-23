import { DOMESTIC_CUP_NAME, SUPER_CUP_NAME } from "./football";

// Live match updates, from Highlightly's free plan (100 requests a day). One request brings the
// score, minute, goals, cards and match numbers, so a match costs about 70.

/** The job may start this long before kick-off: in time for the one-hour reminder and the lineups. */
export const LIVE_FROM_MINUTES = 75;
/** A match still unfinished this long after kick-off is given up on. Covers extra time and penalties. */
export const LIVE_UNTIL_MINUTES = 210;

/** Highlightly names the teams from about 40 minutes before kick-off. */
export const LINEUP_CHECK_FROM_MINUTES = 40;
export const LINEUP_CHECK_EVERY_MINUTES = 10;

/** During the match, how often to ask for team sheets that never came, so they cannot eat the day. */
export const LIVE_TEAM_SHEET_TRIES = 5;

export const LIVE_CHECK_EVERY_MINUTES = 2;
export const HALF_TIME_CHECK_EVERY_MINUTES = 4;
/** A normal match, half-time and stoppage included: how far today's requests must stretch. */
export const LIVE_EXPECTED_MINUTES = 125;
/** Kept back for the lineups and ratings after the final whistle. */
export const LIVE_KEEP_REQUESTS = 8;
/** How often to look when the requests have run down to that. */
export const LIVE_SLOW_CHECK_MINUTES = 10;
/** The job stops after this many failed checks in a row; the timer starts a fresh one. */
export const LIVE_MAX_FAILURES = 10;

/** A live score older than this is not shown as live: the feed or the job has stopped. */
export const LIVE_STALE_MINUTES = 15;
/** How often an open page asks whether anything changed. */
export const LIVE_PAGE_CHECK_MS = 30_000;

/**
 * Cups the main football source does not carry, by Highlightly's league id. `name` is ours, as
 * stored and translated. Friendlies are left out on purpose.
 */
export const CUPS = [
  { leagueId: "122477", name: DOMESTIC_CUP_NAME },
  { leagueId: "473940", name: SUPER_CUP_NAME },
] as const;

/** Highlightly's round names to the ones the app already words in both languages. */
export const CUP_ROUNDS: Record<string, string> = {
  "Round of 16": "Last 16",
  "Quarter-finals": "Quarter finals",
  "Semi-finals": "Semi finals",
  Final: "Final",
};
