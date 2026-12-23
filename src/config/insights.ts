// The Insights page ("the brain"): its breakdowns of Barça's next matches and of how Barça play,
// built from every result in their competitions. Every threshold the analysis uses lives here.

/** Breakdowns are written for this many of Barça's next matches. */
export const UPCOMING_BREAKDOWNS = 3;

/** "Recent form": a team's last this many matches in the competition. */
export const BRAIN_FORM_MATCHES = 5;

/** A team needs this many matches in the competition before it is profiled at all. */
export const PROFILE_MIN_MATCHES = 3;

/**
 * A rate that rests on fewer matches than this (points when behind at half-time, against the top
 * half…) is left out of the league ranks: one match is a story, not a pattern.
 */
export const RANK_MIN_SAMPLE = 3;

/** League ranks are only shown when at least this many teams are ranked. */
export const RANK_MIN_TEAMS = 10;

/** A rank this high or better is a strength. */
export const STRENGTH_TOP_RANK = 3;
/** At most this many strengths and weak spots are shown, and at most this many from one area. */
export const STRENGTHS_SHOWN = 4;
export const WEAK_SPOTS_SHOWN = 3;
export const PER_AREA_SHOWN = 2;

/* ---------- Keys to the game ---------- */

/** At most this many keys per match. */
export const KEYS_SHOWN = 4;
/** "Fortress" or "weak at home/away": a venue rank this close to the top or bottom of the league. */
export const KEY_VENUE_RANK_EDGE = 4;
/** Played at least this many at that venue. */
export const KEY_VENUE_MIN_MATCHES = 3;
/** "They fade" / "they start fast": at least this share of their goals in one half… */
export const KEY_HALF_SHARE = 0.6;
/** …out of at least this many goals. */
export const KEY_HALF_MIN_GOALS = 6;
/** Against the top half: points per match at or below this is a weakness, at or above this a threat. */
export const KEY_VS_TOP_LOW_PPG = 0.75;
export const KEY_VS_TOP_HIGH_PPG = 1.7;
/** Goals conceded or clean sheets: a rank this close to the bottom or top of the league. */
export const KEY_DEFENCE_RANK_EDGE = 3;
/** "Often blank": failed to score in at least this share of matches. */
export const KEY_BLANK_SHARE = 0.4;
/** In or out of form: recent points per match this far above or below the matches before. */
export const KEY_FORM_SWING_PPG = 0.7;
/** "Never beaten at half-time": at least this many points won from behind at the break. */
export const KEY_COMEBACK_POINTS = 4;
/** Danger man: at least this share of the team's goals… */
export const KEY_DANGER_SHARE = 0.3;
/** …and at least this many goals. */
export const KEY_DANGER_MIN_GOALS = 4;
/** "Barça drop points here": lost at least this many at the venue. */
export const KEY_BARCA_VENUE_LOSSES = 2;

/** Each side's top scorers shown in a breakdown. */
export const SCORERS_SHOWN = 3;

/* ---------- Claude's previews (npm run previews) ---------- */

/** Previews are rewritten when their numbers change, at most this many per run. */
export const PREVIEWS_PER_RUN = 3;

/* ---------- The dossier (Barça's own file) ---------- */

/** Teams in the title race chart, Barça included. */
export const DOSSIER_RACE_TEAMS = 4;
/** A league rank below this is a "pain point": others clearly do it better. */
export const DOSSIER_GAP_RANK = 4;
export const DOSSIER_GAPS_SHOWN = 3;
/** Barça scorers shown with their photos. */
export const DOSSIER_PLAYERS_SHOWN = 6;
/** One player with at least this share of the goals is called out as a risk. */
export const DOSSIER_DEPENDENCE_SHARE = 0.3;
/** Rows in a match's "where it will be decided" comparison. */
export const MATCHUP_ROWS_SHOWN = 4;

/* ---------- The forecast (match odds and the title race) ---------- */

/** A team's scoring rates are pulled towards the league average as if it had also played this many average matches. */
export const FORECAST_PRIOR_MATCHES = 5;
/** No forecast until the competition has at least this many finished matches. */
export const FORECAST_MIN_MATCHES = 40;
/** …and each team has played at least this many of them. */
export const FORECAST_MIN_TEAM_MATCHES = 3;
/** Scorelines are summed up to this many goals a side. */
export const FORECAST_MAX_GOALS = 10;
/** Most likely scorelines shown for a match. */
export const FORECAST_SCORES_SHOWN = 3;
/** Times the rest of the league season is played out. */
export const FORECAST_SEASON_RUNS = 4000;
/** Teams listed in the title race forecast. */
export const FORECAST_TITLE_TEAMS = 4;
/** Places that play in the Champions League. */
export const FORECAST_TOP_PLACES = 4;
/** Barça's next league matches shown as the run-in. */
export const RUN_IN_MATCHES = 5;

/* ---------- Up close: the latest matches with full numbers (Highlightly) ---------- */

/** Matches in the "up close" chart, and the window the in-form eleven is picked from. */
export const UP_CLOSE_MATCHES = 5;
/** One match is no run of form: the section waits for a second. */
export const UP_CLOSE_MIN_MATCHES = 2;
/** A rating counts towards a player's form only from this many minutes on the pitch… */
export const FORM_MIN_MINUTES = 20;
/** …and a player needs this many such matches before their average means anything. */
export const FORM_MIN_MATCHES = 2;
/**
 * A player fits a place in the eleven when they started a match within this distance of it
 * (the pitch is 1 wide and 1 long), so nobody is put where they have not played.
 */
export const FORM_SLOT_REACH = 0.2;
/** A match with no substitution runs this long, for counting minutes. */
export const FULL_MATCH_MINUTES = 90;

/* ---------- What the page picks from the analysis ---------- */

/** Keys shown beside the next match: the strongest few, so the card reads at a glance. */
export const STAGE_KEYS_SHOWN = 3;
