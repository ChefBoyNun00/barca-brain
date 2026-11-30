// Team numbers for one match, and past meetings with an opponent, independent of any provider.
// Told from Barça's side, like the rest of the app: `barca` is always Barça's numbers.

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
  bigChances: number | null;
  bigChancesMissed: number | null;
  passes: number | null;
  accuratePasses: number | null;
  /** Passes played in the opponent's half: how much of the game happened up the pitch. */
  oppositionHalfPasses: number | null;
  touchesInOppositionBox: number | null;
  corners: number | null;
  tackles: number | null;
  interceptions: number | null;
  keeperSaves: number | null;
  duelsWon: number | null;
  fouls: number | null;
};

export type GoalMoment = {
  minute: number;
  /** Stoppage time: 3 in 90+3. */
  addedMinute: number | null;
  /** Barça scored it. An opponent's own goal counts for Barça. */
  forBarca: boolean;
};

export type MatchStats = {
  barcaFormation: string | null;
  opponentFormation: string | null;
  barca: SideStats;
  opponent: SideStats;
  /** Null when the goals could not be read; an empty list means a goalless match. */
  goals: GoalMoment[] | null;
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

/** A Barça match as a provider lists it, before it is tied to one of our fixtures. */
export type ListedMatch = {
  externalId: string;
  kickoffAt: Date;
  barcaIsHome: boolean;
  finished: boolean;
};

export type FetchedMatchFacts = {
  /** Null until the match is played, or when the source has no numbers for it. */
  stats: MatchStats | null;
  headToHead: HeadToHead | null;
};
