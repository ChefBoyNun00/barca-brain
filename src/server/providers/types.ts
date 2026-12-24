import type { NewsFeed } from "@/config/news";
import type {
  DomainFixture,
  DomainPlayer,
  DomainPlayerPhoto,
  DomainScorer,
  DomainStanding,
} from "@/domain/football";
import type { FetchedLiveMatch } from "@/domain/live";
import type { FetchedMatchRoom, MatchRoomDetails } from "@/domain/match-room";
import type { FetchedMatchFacts, ListedMatch } from "@/domain/match-stats";

/** The contract between ingest and any football API. Only domain types cross it. */
export interface FootballProvider {
  name: string;
  getTeamFixtures(params: { teamId: string; season: number }): Promise<DomainFixture[]>;
  getSquad(teamId: string): Promise<DomainPlayer[]>;
  getStandings(competitionId: string, season: number): Promise<DomainStanding[]>;
  /** Every listed scorer in the competition, not only one team's. */
  getSeasonScorers(competitionId: string, season: number): Promise<DomainScorer[]>;
  /** Every match of the competition's season, not only one team's: the raw material for profiling any opponent. */
  getCompetitionFixtures(competitionId: string, season: number): Promise<DomainFixture[]>;
}

/** Finds a freely licensed photo. Null means none could be matched with confidence. */
export interface PlayerPhotoProvider {
  findPlayerPhoto(player: {
    name: string;
    birthDate: string;
  }): Promise<DomainPlayerPhoto | null>;
}

/** One HTTP reply. `body` stays unknown because it is only stored or counted, never read. */
export type ProviderResponseEvent = {
  provider: string;
  endpoint: string;
  params: Record<string, string | number>;
  httpStatus: number;
  body: unknown;
};

export type ProviderHooks = {
  /** Called for every reply, so ingest can count requests and keep raw payloads. */
  onResponse?: (event: ProviderResponseEvent) => void;
};

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly context: {
      provider: string;
      endpoint: string;
      params: Record<string, string | number>;
      httpStatus?: number;
    },
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Lineups, absences and events for Barça's latest and next match. */
export interface MatchRoomProvider {
  name: string;
  /** `warnings` names sections that could not be read; those come back as null. */
  getBarcaMatchRooms(): Promise<{ rooms: FetchedMatchRoom[]; warnings: string[] }>;
}

/** One of Barça's matches in a provider's season list, in the provider's own ids. */
export type ListedBarcaMatch = {
  externalId: string;
  kickoffAt: Date;
  barcaIsHome: boolean;
  finished: boolean;
  /** It will not be played on this date: postponed or cancelled. */
  calledOff: boolean;
  leagueId: string | null;
  round: string | null;
  opponent: { externalId: string; name: string; logoUrl: string | null };
  homeGoals: number | null;
  awayGoals: number | null;
};

/** Lineups, events and numbers for any one of Barça's matches. */
export interface MatchDetailsProvider {
  name: string;
  /** Requests left today after the latest reply. Null before the first, or when not told. */
  requestsLeft(): number | null;
  listBarcaMatches(season: number): Promise<ListedBarcaMatch[]>;
  /**
   * Null when an upcoming match has no announced teams yet. `barcaNames` are the names to show
   * for our players. Sections that could not be read come back as null and are named in `warnings`.
   */
  getMatchRoom(
    match: { externalId: string; played: boolean; barcaNames: readonly string[] },
    warnings: string[],
  ): Promise<MatchRoomDetails | null>;
  /**
   * The match as it stands now, for one request. The team sheets cost one more, only until both
   * are known: they are kept for the rest of this run.
   */
  getLiveMatch(
    match: { externalId: string; barcaNames: readonly string[] },
    warnings: string[],
  ): Promise<FetchedLiveMatch>;
}

/** Match reports (team and player numbers, shots, passing) and head-to-heads, for any team. */
export interface MatchStatsProvider {
  name: string;
  /** The provider's own id for Barça. */
  barcaExternalId: string;
  /** Every match of a team's season the source lists, played or not, told from that team. */
  listTeamMatches(teamExternalId: string): Promise<ListedMatch[]>;
  /**
   * `played` asks for the full report as well. Sections that could not be read come back as
   * null and are named in `warnings`.
   */
  getMatchFacts(
    match: { matchExternalId: string; teamExternalId: string; played: boolean },
    warnings: string[],
  ): Promise<FetchedMatchFacts>;
}

export type FeedArticle = {
  url: string;
  outlet: string;
  title: string;
  snippet: string | null;
  publishedAt: Date;
  /** YouTube only: the id the embed plays. */
  videoId?: string | null;
  /** Fan threads only: who posted it. */
  author?: string | null;
  /** Podcasts only: the episode's audio file. */
  audioUrl?: string | null;
  /** The photo the outlet attached to the article, when it gave one. */
  imageUrl?: string | null;
};

export interface NewsProvider {
  fetchFeed(feed: NewsFeed): Promise<FeedArticle[]>;
}
