// All football IDs and API settings live here. Logic must never inline them.

export const FOOTBALL_PROVIDERS = ["api-football", "football-data"] as const;
export type FootballProviderName = (typeof FOOTBALL_PROVIDERS)[number];

/** 2026 means the 2026-27 season. */
export const CURRENT_SEASON = 2026;

/** The domestic cup, as stored in the competitions table. It is not a European match. */
export const DOMESTIC_CUP_NAME = "Copa del Rey";
export const SUPER_CUP_NAME = "Supercopa de España";

export const API_FOOTBALL = {
  baseUrl: "https://v3.football.api-sports.io",
  authHeader: "x-apisports-key",
  requestTimeoutMs: 15_000,
  teamId: 529,
  competitions: [
    { key: "la_liga", id: 140 },
    { key: "ucl", id: 2 },
    { key: "copa", id: 143 },
  ],
} as const;

export const FOOTBALL_DATA = {
  baseUrl: "https://api.football-data.org",
  authHeader: "X-Auth-Token",
  requestTimeoutMs: 15_000,
  maxRetries: 3,
  retryBaseDelayMs: 1_000,
  /** Scorers are cut off at this limit: 100 dropped 6 of 13 Barça La Liga scorers. */
  scorersLimit: 1_000,
  teamId: 81,
  competitions: [
    { key: "la_liga", code: "PD" },
    { key: "ucl", code: "CL" },
  ],
} as const;

/** What ingest fetches, in each provider's own IDs. */
export type IngestTarget = { teamId: string; competitionIds: readonly string[] };

export const INGEST_TARGETS: Partial<Record<FootballProviderName, IngestTarget>> = {
  "football-data": {
    teamId: String(FOOTBALL_DATA.teamId),
    competitionIds: FOOTBALL_DATA.competitions.map((competition) => competition.code),
  },
};

/**
 * The table after a Barça league match. The daily ingest only runs once a night, so the matchday
 * workflow also checks, every 15 minutes, whether the table is missing a match Barça has played:
 * from this long after kickoff (the final whistle, plus time for the provider to update)…
 */
export const TABLE_REFRESH_FROM_HOURS = 2;
/**
 * …until this long after kickoff. Long, because GitHub runs the 15-minute schedule only a few times
 * a day: with 8 hours, a match on 12 Dec 2026 got no run inside the window and stayed "not played".
 */
export const TABLE_REFRESH_UNTIL_HOURS = 30;
/** Never sooner than this after the last ingest, so a slow provider cannot eat the daily budget. */
export const TABLE_REFRESH_EVERY_MINUTES = 30;

/** La Liga has 20 clubs, so each plays 38 league matches. Used to project a points total. */
export const LEAGUE_MATCHES = 38;

/**
 * Months (1 = January) when the table offers the "play out the season" simulator: the run-in,
 * when the title race is close enough to be worth playing with. The page itself always works.
 */
export const SEASON_SIM_MONTHS: readonly number[] = [4, 5];
