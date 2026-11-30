// The match-stats import (`npm run match-stats`) and the Insights page it feeds.

/**
 * At most this many matches per run (two FotMob requests each: details and pass network).
 * The first runs backfill the season a dozen matches at a time.
 */
export const MATCH_STATS_MAX_MATCHES_PER_RUN = 12;

/** Scouting the next opponent: their latest this many played matches, any competition. */
export const SCOUTING_MATCHES = 5;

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

/** The Players tab lists players with at least this many minutes in matches with numbers. */
export const PLAYER_MIN_MINUTES = 270;
/** A player's traits ("Chief creator"…) come from ranking in this many of the team's top per 90. */
export const PLAYER_TRAIT_TOP = 2;

/** The shape map shows this many players: the most-used, by minutes, in matches with a pass network. */
export const SHAPE_PLAYERS = 11;
/** The shape map draws this many of the strongest passing links between them. */
export const PASS_LINKS_SHOWN = 12;

/**
 * How far (share of pitch length or width) a player's real average position must be from his
 * line-up slot before the page calls it a movement: a full-back stepping into midfield, a winger
 * drifting inside, a striker dropping deep.
 */
export const ROLE_SHIFT_ALONG = 0.12;
export const ROLE_SHIFT_ACROSS = 0.12;
