// The match-stats import (`npm run match-stats`) and the Insights page it feeds.

/** At most this many match pages per run. The first run backfills the season in two or three runs. */
export const MATCH_STATS_MAX_MATCHES_PER_RUN = 12;

/** Pause between FotMob requests, so a backfill does not hammer an unofficial API. */
export const MATCH_STATS_REQUEST_GAP_MS = 750;

/**
 * A played match is fetched once more when it is this old: FotMob finishes its numbers (xG,
 * duels) a while after the final whistle, so a copy taken sooner can be incomplete.
 */
export const MATCH_STATS_FINAL_AFTER_HOURS = 6;

/** The next match's head-to-head is refetched once it is older than this. */
export const HEAD_TO_HEAD_REFRESH_HOURS = 24;

/** "Recent form" on the Insights page: the last this many played matches… */
export const FORM_WINDOW = 5;
/** …compared with the matches before them, once there are at least this many played in all. */
export const FORM_MIN_MATCHES = 8;
/** Points per match up or down by this much (recent vs before) calls the team rising or dipping. */
export const FORM_SWING_PPG = 0.4;
/** With points steady, an xG difference per match up or down by this much decides it instead. */
export const FORM_SWING_XG = 0.5;

/** The form strip shows this many matches. */
export const FORM_STRIP_MATCHES = 10;

/** Goal-timing buckets, in minutes. The last one takes stoppage time too. */
export const GOAL_TIME_BUCKETS: readonly (readonly [number, number])[] = [
  [1, 15],
  [16, 30],
  [31, 45],
  [46, 60],
  [61, 75],
  [76, 90],
];

/** Past meetings shown for the next opponent. */
export const HEAD_TO_HEAD_SHOWN = 6;

/** "This week in history": dates this many days either side of today count. */
export const HISTORY_WINDOW_DAYS = 7;
