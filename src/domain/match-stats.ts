// What one team did in one match, independent of any provider: the raw material of the Insights
// page. Told from one team's side: `team` is the team the report is about (Barça for our own
// matches, the next opponent for scouting), `opponent` the side they played.
//
// Pitch coordinates are always seen from that team, attacking up the screen:
//   along   0 = own goal line, 1 = the opponent's goal line
//   across  0 = the team's left touchline, 1 = its right touchline

/** Bump when the report gains a field, so the import fetches every match again. */
export const MATCH_REPORT_VERSION = 2;

/** One side's numbers. Null means the source did not give it, which is not the same as zero. */
export type SideStats = {
  /** Share of the ball, 0 to 100. */
  possession: number | null;
  /** Expected goals: how many goals the chances were worth, on average. */
  xg: number | null;
  xgOpenPlay: number | null;
  xgSetPlay: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  shotsInsideBox: number | null;
  bigChances: number | null;
  bigChancesMissed: number | null;
  passes: number | null;
  accuratePasses: number | null;
  ownHalfPasses: number | null;
  /** Passes played in the opponent's half: how much of the game happened up the pitch. */
  oppositionHalfPasses: number | null;
  longBalls: number | null;
  accurateLongBalls: number | null;
  crosses: number | null;
  accurateCrosses: number | null;
  touchesInOppositionBox: number | null;
  corners: number | null;
  offsides: number | null;
  tackles: number | null;
  interceptions: number | null;
  clearances: number | null;
  keeperSaves: number | null;
  duelsWon: number | null;
  aerialsWon: number | null;
  dribbles: number | null;
  fouls: number | null;
};

export type PitchPoint = { along: number; across: number };

export type GoalMoment = {
  minute: number;
  /** Stoppage time: 3 in 90+3. */
  addedMinute: number | null;
  /** The report's team scored it. An opponent's own goal counts for the team. */
  forTeam: boolean;
};

export type ShotSituation = "open-play" | "fast-break" | "corner" | "set-piece" | "free-kick" | "penalty";
export type ShotResult = "goal" | "saved" | "missed" | "blocked";

export type Shot = {
  minute: number;
  player: string;
  forTeam: boolean;
  /** Where it was hit from, seen from the shooting side. */
  at: PitchPoint;
  xg: number;
  situation: ShotSituation;
  body: "left" | "right" | "head" | "other";
  result: ShotResult;
};

/** One player's match, for the report's team only. Per-match totals, not per 90. */
export type PlayerMatch = {
  /** The source's player id, so the same player is recognised across matches. */
  id: string;
  name: string;
  started: boolean;
  minutes: number;
  /** Where the line-up put him (the formation slot). */
  slot: PitchPoint | null;
  /** Where he actually was on average when on the ball (from the pass network). */
  average: PitchPoint | null;
  rating: number | null;
  goals: number;
  assists: number;
  xg: number;
  xa: number;
  shots: number;
  chancesCreated: number;
  passes: number;
  accuratePasses: number;
  finalThirdPasses: number;
  touches: number;
  boxTouches: number;
  dribbles: number;
  dribbleAttempts: number;
  defensiveActions: number;
  tackles: number;
  interceptions: number;
  recoveries: number;
  duelsWon: number;
  duelsLost: number;
  aerialsWon: number;
  dispossessed: number;
  fouls: number;
};

/** Completed passes from one player to another. */
export type PassPair = { from: string; to: string; count: number };

export type Substitution = {
  minute: number;
  on: string;
  off: string | null;
  reason: "tactical" | "injury" | "other";
};

export type HalfStats = { team: SideStats; opponent: SideStats };

export type MatchReport = {
  version: typeof MATCH_REPORT_VERSION;
  formation: string | null;
  opponentFormation: string | null;
  coach: string | null;
  team: SideStats;
  opponent: SideStats;
  halves: { first: HalfStats; second: HalfStats } | null;
  /** Null when the goals could not be read; an empty list means a goalless match. */
  goals: GoalMoment[] | null;
  shots: Shot[] | null;
  players: PlayerMatch[] | null;
  passPairs: PassPair[] | null;
  /** The team's completed passes in the final third, by lane. */
  lanes: { left: number; centre: number; right: number } | null;
  /**
   * Who was on top in each 15-minute spell, from the source's momentum line, averaged:
   * above 0 the team, below 0 the opponent. Range -100 to 100.
   */
  momentum: number[] | null;
  substitutions: Substitution[] | null;
};

/** One past meeting, finished, from Barça's side. */
export type Meeting = {
  kickoffAt: Date;
  competition: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
};

/** The meetings the source lists for an upcoming match, newest first. */
export type HeadToHead = { meetings: Meeting[] };

/** A team's match as a provider lists it, before it is tied to anything of ours. */
export type ListedMatch = {
  externalId: string;
  kickoffAt: Date;
  isHome: boolean;
  finished: boolean;
  opponent: { externalId: string; name: string };
  /** Null until played. */
  goalsFor: number | null;
  goalsAgainst: number | null;
  competition: string;
};

export type FetchedMatchFacts = {
  /** Null until the match is played, or when the source has no numbers for it. */
  report: MatchReport | null;
  headToHead: HeadToHead | null;
};

/** A scouted match of the next opponent, with its report told from that opponent's side. */
export type ScoutedMatch = {
  externalId: string;
  teamExternalId: string;
  kickoffAt: Date;
  isHome: boolean;
  opponentName: string;
  goalsFor: number;
  goalsAgainst: number;
  competition: string;
  report: MatchReport;
};
