// Highlightly: lineups, match events, match numbers and player ratings. Free plan: 100 requests a day.
// Its terms allow storing and showing the data in an app. They leave logos and photos to us, so
// none of its pictures are used.

export const HIGHLIGHTLY = {
  baseUrl: "https://soccer.highlightly.net",
  authHeader: "x-rapidapi-key",
  requestTimeoutMs: 15_000,
  /** Highlightly's own id for FC Barcelona. */
  teamId: 450963,
  /** The most matches one list request can return: a season's home or away matches fit in one. */
  listLimit: 100,
} as const;

/** One run costs two list requests, then up to three for each of this many matches. */
export const MATCH_DETAILS_MAX_PER_RUN = 5;
/** Old matches stop being filled in at this many requests left, so tonight's lineup still fits. */
export const MATCH_DETAILS_KEEP_REQUESTS = 25;

/** Teams are announced about an hour before kick-off. */
export const LINEUP_FROM_MINUTES = 75;
/** The match is over by now, stoppage time included. */
export const MATCH_OVER_HOURS = 2;
/** Fetched once more at this age, when the source has finished correcting its numbers. */
export const MATCH_FINAL_HOURS = 6;
