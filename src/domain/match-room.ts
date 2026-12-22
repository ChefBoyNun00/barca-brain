// What the Matchday Room shows, independent of the database and any provider.
// Told from Barça's side, like the rest of the app: `barca` is always Barça's team sheet.

/** When an absent player should be back, as the source states it. */
export type ExpectedReturn =
  /** "About 1-2 weeks": min 1, max 2. "About 2 weeks": both 2. */
  | { kind: "duration"; unit: "days" | "weeks" | "months"; min: number; max: number }
  /** month is 1 to 12. */
  | { kind: "period"; part: "early" | "mid" | "late"; month: number; year: number }
  | { kind: "doubtful" }
  /** Wording we do not recognise. The English original is kept, or null when there was none. */
  | { kind: "unknown"; text: string | null };

export type Absence = {
  name: string;
  reason: "injury" | "suspension" | "other";
  expectedReturn: ExpectedReturn;
};

export type LineupPlayer = {
  name: string;
  shirtNumber: number | null;
  isCaptain: boolean;
  /** The source's match rating out of 10. Null before kickoff or when not given. */
  rating: number | null;
  /** Where the player stands on a pitch drawn from Barça's goal upwards, 0 to 1 on each axis. */
  pitch: { x: number; y: number } | null;
  subbedOnAt: number | null;
  subbedOffAt: number | null;
};

export type TeamSheet = {
  formation: string | null;
  coach: string | null;
  /** Empty until the lineup is announced, about an hour before kickoff. */
  starters: LineupPlayer[];
  bench: LineupPlayer[];
  /** Null when the source does not say who is missing, which is not the same as nobody. */
  absences: Absence[] | null;
};

export type MatchEventKind =
  | "goal"
  | "penalty-goal"
  | "own-goal"
  | "yellow"
  | "red"
  | "missed-penalty";

export type MatchRoomEvent = {
  kind: MatchEventKind;
  minute: number;
  /** Stoppage time: 3 in 90+3. */
  addedMinute: number | null;
  player: string;
  /**
   * Goals: Barça scored it, so an opponent's own goal is for Barça.
   * Cards and missed penalties: the player is Barça's.
   */
  forBarca: boolean;
};

/** One side's match numbers. Null means the source did not give it, which is not zero. */
export type RoomSideStats = {
  /** Share of the ball, 0 to 100. */
  possession: number | null;
  xg: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  bigChances: number | null;
};

/** Everything the room shows about one match. A section the source could not give is null. */
export type MatchRoomDetails = {
  barca: TeamSheet | null;
  opponent: TeamSheet | null;
  /**
   * Whether the team sheets are the source's guess or the announced teams.
   * Null when the source did not say (and for rooms saved before this was recorded).
   */
  lineupKind: "predicted" | "confirmed" | null;
  events: MatchRoomEvent[] | null;
  playerOfTheMatch: { name: string; rating: number | null; forBarca: boolean } | null;
  stadium: string | null;
  referee: string | null;
  stats: { barca: RoomSideStats; opponent: RoomSideStats } | null;
};

/** `source` is the provider the room came from, as stored: "highlightly" or "fotmob". */
export type MatchRoom = MatchRoomDetails & { source: string; updatedAt: Date };

/** One match as a provider found it, before it is tied to one of our fixtures. */
export type FetchedMatchRoom = {
  externalId: string;
  kickoffAt: Date;
  barcaIsHome: boolean;
  details: MatchRoomDetails;
};
