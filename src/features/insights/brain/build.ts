// Puts the brain together: a breakdown of each of Barça's next matches, and Barça's own season
// read the same way. Shared by the page and by the job that asks Claude for previews, so both
// always see the same numbers.

import { SCORERS_SHOWN, UPCOMING_BREAKDOWNS } from "@/config/insights";
import type { CompetitionResult, CompetitionScorer, CompetitionStanding } from "@/domain/brain";
import type { SeasonMatch } from "@/domain/home";
import { buildMatchKeys, type MatchKey } from "./keys";
import { buildAllProfiles, type TeamProfile } from "./profile";
import { lowestRank, rankTeams, strengthsOf, weakSpotsOf, type MetricKey, type Rank } from "./ranks";

export type BrainData = {
  barcaId: string;
  matches: SeasonMatch[];
  results: CompetitionResult[];
  standings: CompetitionStanding[];
  scorers: CompetitionScorer[];
};

export type SideView = {
  profile: TeamProfile;
  ranks: Map<MetricKey, Rank> | undefined;
  strengths: Rank[];
  weakSpots: Rank[];
  lowest: Rank | null;
  standing: CompetitionStanding | null;
  scorers: CompetitionScorer[];
};

export type Breakdown = {
  match: SeasonMatch;
  competitionId: string;
  barca: SideView;
  opponent: SideView;
  keys: MatchKey[];
};

/** A fixture whose competition or opponent has no results yet (a first match, a cup we do not cover). */
export type ThinBreakdown = { match: SeasonMatch; reason: "no-competition" | "no-opponent" };

/** The next not-yet-played matches, soonest first. */
export function upcomingMatches(matches: SeasonMatch[], now: Date, count = UPCOMING_BREAKDOWNS): SeasonMatch[] {
  return matches
    .filter((m) => m.status === "scheduled" && m.kickoffAt > now && m.opponent !== null)
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
    .slice(0, count);
}

/** Competition ids by name, from the results themselves: fixtures carry the name, results the id. */
function competitionIds(results: CompetitionResult[]): Map<string, string> {
  return new Map(results.map((r) => [r.competition, r.competitionId]));
}

/** Profiles and ranks per competition, worked out once for every breakdown that needs them. */
function competitionView(data: BrainData) {
  const cache = new Map<string, { profiles: Map<string, TeamProfile>; ranks: Map<string, Map<MetricKey, Rank>> }>();
  return (competitionId: string) => {
    const cached = cache.get(competitionId);
    if (cached) return cached;
    const profiles = buildAllProfiles(data.results, data.standings, competitionId);
    const view = { profiles: new Map(profiles.map((p) => [p.teamId, p])), ranks: rankTeams(profiles) };
    cache.set(competitionId, view);
    return view;
  };
}

function sideView(
  data: BrainData,
  view: { profiles: Map<string, TeamProfile>; ranks: Map<string, Map<MetricKey, Rank>> },
  teamId: string,
  competitionId: string,
): SideView | null {
  const profile = view.profiles.get(teamId);
  if (!profile) return null;
  const ranks = view.ranks.get(teamId);
  return {
    profile,
    ranks,
    strengths: strengthsOf(ranks),
    weakSpots: weakSpotsOf(ranks),
    lowest: lowestRank(ranks),
    standing: data.standings.find((row) => row.competitionId === competitionId && row.teamId === teamId) ?? null,
    scorers: data.scorers.filter((s) => s.competitionId === competitionId && s.teamId === teamId).slice(0, SCORERS_SHOWN),
  };
}

export function buildBreakdowns(data: BrainData, now: Date): (Breakdown | ThinBreakdown)[] {
  const ids = competitionIds(data.results);
  const viewOf = competitionView(data);
  return upcomingMatches(data.matches, now).map((match) => {
    const competitionId = ids.get(match.competition);
    if (!competitionId) return { match, reason: "no-competition" };
    const view = viewOf(competitionId);
    const opponentId = match.opponent?.id ?? "";
    const barca = sideView(data, view, data.barcaId, competitionId);
    const opponent = sideView(data, view, opponentId, competitionId);
    if (!barca || !opponent) return { match, reason: "no-opponent" };
    return {
      match,
      competitionId,
      barca,
      opponent,
      keys: buildMatchKeys({
        barca: barca.profile,
        opponent: opponent.profile,
        barcaRanks: barca.ranks,
        opponentRanks: opponent.ranks,
        barcaAtHome: match.isHome,
        opponentScorers: data.scorers.filter((s) => s.competitionId === competitionId && s.teamId === opponentId),
      }),
    };
  });
}

export const isFullBreakdown = (b: Breakdown | ThinBreakdown): b is Breakdown => "keys" in b;

/** Barça's own season in the league, read the same way as any opponent. Null before any league result. */
export function buildBarcaView(data: BrainData): (SideView & { competitionId: string; competition: string }) | null {
  const league = data.results.find((r) => r.isLeague && (r.home.id === data.barcaId || r.away.id === data.barcaId));
  if (!league) return null;
  const view = competitionView(data)(league.competitionId);
  const side = sideView(data, view, data.barcaId, league.competitionId);
  return side ? { ...side, competitionId: league.competitionId, competition: league.competition } : null;
}
