// The Insights page's whole-competition view: every result and scorer in La Liga and the Champions
// League, so Barça's next opponents can be read from their own season, not only from Barça's.

export type ResultTeam = { id: string; name: string; logoUrl: string | null };

/** One finished match of a competition, any two teams. */
export type CompetitionResult = {
  id: string;
  competitionId: string;
  /** The competition's name as stored, e.g. "Primera Division". */
  competition: string;
  isLeague: boolean;
  kickoffAt: Date;
  home: ResultTeam;
  away: ResultTeam;
  homeGoals: number;
  awayGoals: number;
  /** Null when the source gave no half-time score. */
  homeGoalsHalfTime: number | null;
  awayGoalsHalfTime: number | null;
};

/** A competition's table row, any team. */
export type CompetitionStanding = {
  competitionId: string;
  teamId: string;
  rank: number;
  points: number;
  played: number | null;
};

export type CompetitionScorer = {
  competitionId: string;
  teamId: string;
  name: string;
  goals: number;
  assists: number | null;
  penalties: number | null;
  matchesPlayed: number | null;
};

/** What Claude wrote about one upcoming match. Same shape in each language. */
export type PreviewText = {
  headline: string;
  standfirst: string;
  body: string[];
  keyFacts: string[];
};

export type MatchPreview = {
  fixtureId: string;
  model: string;
  createdAt: Date;
  en: PreviewText;
  /** Null until the Hebrew is written; the page then shows the English preview to no one in Hebrew. */
  he: PreviewText | null;
};
