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

/* ---------- The broadcast page ---------- */

/** "Who's hot": a player's form counts only from matches where he played at least this long. */
export const FORM_RATING_MIN_MINUTES = 30;
/** …and needs this many such matches in the last FORM_WINDOW, and before them. */
export const FORM_RECENT_MIN_APPS = 3;
export const FORM_BEFORE_MIN_APPS = 4;
/** An average FotMob rating up or down by this much (last 5 vs before) makes a player hot or cold. */
export const FORM_RATING_SWING = 0.3;
/** "On fire" also needs a recent average of at least this; "cooling off" a recent average below this. */
export const FORM_HOT_MIN_RATING = 7.3;
export const FORM_COLD_MAX_RATING = 7.0;
/** At most this many hot, and this many cold, players. */
export const FORM_PLAYERS_SHOWN = 3;

/** Finishing above or below the chances: only players with this many shots… */
export const FINISHING_MIN_SHOTS = 12;
/** …and goals this far from their xG. */
export const FINISHING_MIN_GAP = 2;
export const FINISHING_SHOWN = 2;

/* ---------- The deeper analysis (analysis.ts) ---------- */

/** A match's regular length. Stoppage time is folded into the end of each half. */
export const MATCH_MINUTES = 90;
/** The xG trend's rolling average covers this many matches. */
export const XG_TREND_WINDOW = 5;
/** …and a change of at least this much in (xG made − xG allowed) per match counts as a real change. */
export const XG_TREND_SWING = 0.3;
/** Ahead / level / behind: rates per 90 are shown only after this many minutes in that state. */
export const GAME_STATE_MIN_MINUTES = 90;
/** "Who drives the attack": players with at least this many minutes, and this many of them. */
export const DRIVERS_MIN_MINUTES = 450;
export const DRIVERS_SHOWN = 5;
/** The last match's best players, by FotMob rating. */
export const LAST_MATCH_STARS = 3;
/** "What's at stake" is shown only when the two teams are this close in points: beyond it, one result changes nothing. */
export const STAKES_MAX_GAP = 9;
/** Last 5 against before: a change smaller than this share of the old value counts as no change. */
export const TREND_SAME_SHARE = 0.05;
/** The player-of-the-season race shows this many players. */
export const SEASON_RACE_PLAYERS = 8;
/** "Winning it back": players with this many minutes, and this many of them. */
export const BALL_WINNERS_MIN_MINUTES = 450;
export const BALL_WINNERS_SHOWN = 5;
