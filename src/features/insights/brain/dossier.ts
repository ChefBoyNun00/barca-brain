// The dossier: everything the Insights page says about Barça, worked out from the stored results,
// tables and scorers. Pure functions, so every figure on the page is testable.
//
// Two kinds of scope, and the page says which is which:
//   - ranks and comparisons with other teams use the league only (everyone plays the same teams);
//   - Barça's own story (margins, defeats, scorers) uses every competition we have results for.

import {
  DOSSIER_DEPENDENCE_SHARE,
  DOSSIER_GAP_RANK,
  DOSSIER_GAPS_SHOWN,
  DOSSIER_PLAYERS_SHOWN,
  DOSSIER_RACE_TEAMS,
} from "@/config/insights";
import type { CompetitionResult, ResultTeam } from "@/domain/brain";
import { buildBarcaView, type BrainData } from "./build";
import { buildAllProfiles, halfTimeState, recordOf, teamMatches, type HalfTimeState, type TeamMatch, type TeamProfile, type TeamRecord } from "./profile";
import { rankTeams, type MetricFormat, type MetricKey, type Rank } from "./ranks";

/** The measures on the radar, in order round the circle. */
export const RADAR_AXES = [
  "goalsFor",
  "scoredFirstHalf",
  "scoredSecondHalf",
  "goalsAgainst",
  "cleanSheets",
  "homeForm",
  "awayForm",
  "vsTopHalf",
] as const satisfies readonly MetricKey[];

/** 1 for first in the league, 0 for last. */
export const standingOf = (rank: Pick<Rank, "rank" | "of">): number => (rank.of <= 1 ? 1 : 1 - (rank.rank - 1) / (rank.of - 1));

export type RadarAxis = { metric: MetricKey; score: number; rank: number; of: number; joint: boolean; value: number; format: MetricFormat };

export type FieldTeam = { teamId: string; name: string; logoUrl: string | null; scored: number; conceded: number; isBarca: boolean };

export type RaceLine = { teamId: string; name: string; logoUrl: string | null; isBarca: boolean; points: number[] };

export type MarginKey = "winBig" | "winTwo" | "winOne" | "draw" | "lossOne" | "lossBig";

export type Defeat = {
  id: string;
  kickoffAt: Date;
  competition: string;
  isHome: boolean;
  opponent: ResultTeam;
  goalsFor: number;
  goalsAgainst: number;
  halfTimeFor: number | null;
  halfTimeAgainst: number | null;
};

/** A league measure where other teams do clearly better than Barça, and who does it best. */
export type Gap = { rank: Rank; leader: { name: string; logoUrl: string | null; value: number }; leaders: number };

export type PlayerLine = {
  name: string;
  goals: number;
  assists: number | null;
  penalties: number;
  league: number;
  europe: number;
  /** This player's share of every Barça goal, 0 to 1. */
  share: number;
};

export type CompetitionLine = {
  competitionId: string;
  competition: string;
  isLeague: boolean;
  record: TeamRecord;
  position: number | null;
  teams: number;
};

export type Dossier = {
  /** Every competition together. */
  total: TeamRecord;
  competitions: CompetitionLine[];
  league: CompetitionLine;
  profile: TeamProfile;
  ranks: Map<MetricKey, Rank>;
  radar: RadarAxis[];
  field: FieldTeam[];
  /** The league's average goals a match, for the scatter's crosshair. */
  average: number;
  race: RaceLine[];
  halfAverages: { scoredFirst: number; scoredSecond: number; concededFirst: number; concededSecond: number };
  margins: Record<MarginKey, number>;
  /** All competitions: how matches ended, by whether Barça were ahead, level or behind at half-time. */
  atBreak: { leading: TeamRecord; level: TeamRecord; trailing: TeamRecord };
  /** Players with at least one goal, all competitions. */
  scorerCount: number;
  /** Matches (all competitions) in which Barça conceded, and scored three or more. */
  concededIn: number;
  scoredThreePlus: number;
  bothScored: number;
  defeats: Defeat[];
  gaps: Gap[];
  players: PlayerLine[];
  /** Every goal Barça scored, all competitions: scorers plus own goals. */
  teamGoals: number;
  /** The top scorer, when they alone are at least DOSSIER_DEPENDENCE_SHARE of the goals. */
  dependence: PlayerLine | null;
};

const marginOf = (match: TeamMatch): MarginKey => {
  const margin = match.goalsFor - match.goalsAgainst;
  if (margin >= 3) return "winBig";
  if (margin === 2) return "winTwo";
  if (margin === 1) return "winOne";
  if (margin === 0) return "draw";
  return margin === -1 ? "lossOne" : "lossBig";
};

const perMatch = (total: number, matches: number) => (matches === 0 ? 0 : total / matches);

/** Every team that played in the competition, by id. */
function teamsIn(results: CompetitionResult[], competitionId: string): Map<string, ResultTeam> {
  const teams = new Map<string, ResultTeam>();
  for (const r of results) {
    if (r.competitionId !== competitionId) continue;
    teams.set(r.home.id, r.home);
    teams.set(r.away.id, r.away);
  }
  return teams;
}

/** Points after each of a team's matches, in order. */
function cumulativePoints(matches: TeamMatch[]): number[] {
  let total = 0;
  return matches.map((m) => (total += m.outcome === "W" ? 3 : m.outcome === "D" ? 1 : 0));
}

function playerLines(data: BrainData, leagueId: string, teamGoals: number): PlayerLine[] {
  const byName = new Map<string, PlayerLine>();
  for (const s of data.scorers) {
    if (s.teamId !== data.barcaId) continue;
    const line = byName.get(s.name) ?? { name: s.name, goals: 0, assists: null, penalties: 0, league: 0, europe: 0, share: 0 };
    line.goals += s.goals;
    if (s.assists !== null) line.assists = (line.assists ?? 0) + s.assists;
    line.penalties += s.penalties ?? 0;
    if (s.competitionId === leagueId) line.league += s.goals;
    else line.europe += s.goals;
    byName.set(s.name, line);
  }
  return [...byName.values()]
    // The list can carry a player who only assisted; they are not a scorer.
    .filter((line) => line.goals > 0)
    .map((line) => ({ ...line, share: perMatch(line.goals, teamGoals) }))
    .sort((a, b) => b.goals - a.goals || (b.assists ?? 0) - (a.assists ?? 0) || a.name.localeCompare(b.name));
}

/** Null before Barça have a league result: there is nothing to say yet. */
export function buildDossier(data: BrainData): Dossier | null {
  const view = buildBarcaView(data);
  if (!view?.ranks) return null;
  const leagueId = view.competitionId;
  const profiles = buildAllProfiles(data.results, data.standings, leagueId);
  const ranks = view.ranks;
  const teams = teamsIn(data.results, leagueId);
  const teamOf = (id: string): ResultTeam => teams.get(id) ?? { id, name: "", logoUrl: null };

  const competitionIds = [...new Set(data.results.filter((r) => r.home.id === data.barcaId || r.away.id === data.barcaId).map((r) => r.competitionId))];
  const competitions: CompetitionLine[] = competitionIds.map((competitionId) => {
    const sample = data.results.find((r) => r.competitionId === competitionId) as CompetitionResult;
    const table = data.standings.filter((row) => row.competitionId === competitionId);
    return {
      competitionId,
      competition: sample.competition,
      isLeague: sample.isLeague,
      record: recordOf(teamMatches(data.results, data.barcaId, competitionId)),
      position: table.find((row) => row.teamId === data.barcaId)?.rank ?? null,
      teams: table.length,
    };
  });
  const league = competitions.find((c) => c.competitionId === leagueId) as CompetitionLine;

  const matches = competitionIds
    .flatMap((id) => teamMatches(data.results, data.barcaId, id).map((match) => ({ match, id })))
    .sort((a, b) => a.match.kickoffAt.getTime() - b.match.kickoffAt.getTime());
  const all = matches.map((m) => m.match);

  const radar: RadarAxis[] = RADAR_AXES.flatMap((metric) => {
    const rank = ranks.get(metric);
    return rank
      ? [{ metric, score: standingOf(rank), rank: rank.rank, of: rank.of, joint: rank.joint, value: rank.value, format: rank.format }]
      : [];
  });

  const field: FieldTeam[] = profiles.map((p) => ({
    ...teamOf(p.teamId),
    teamId: p.teamId,
    scored: perMatch(p.overall.goalsFor, p.overall.played),
    conceded: perMatch(p.overall.goalsAgainst, p.overall.played),
    isBarca: p.teamId === data.barcaId,
  }));
  const average = perMatch(
    profiles.reduce((sum, p) => sum + p.overall.goalsFor, 0),
    profiles.reduce((sum, p) => sum + p.overall.played, 0),
  );

  // The top of the table, plus Barça wherever they are.
  const table = data.standings.filter((row) => row.competitionId === leagueId).sort((a, b) => a.rank - b.rank);
  const leaders = table.slice(0, DOSSIER_RACE_TEAMS).map((row) => row.teamId);
  const raceIds = leaders.includes(data.barcaId) ? leaders : [...leaders.slice(0, DOSSIER_RACE_TEAMS - 1), data.barcaId];
  const race: RaceLine[] = raceIds.flatMap((teamId) => {
    const profile = profiles.find((p) => p.teamId === teamId);
    if (!profile) return [];
    const team = teamOf(teamId);
    return [{ teamId, name: team.name, logoUrl: team.logoUrl, isBarca: teamId === data.barcaId, points: cumulativePoints(profile.matches) }];
  });

  const halfMatches = profiles.reduce((sum, p) => sum + p.halves.matches, 0);
  const half = (key: "scoredFirst" | "scoredSecond" | "concededFirst" | "concededSecond") =>
    perMatch(
      profiles.reduce((sum, p) => sum + p.halves[key], 0),
      halfMatches,
    );

  const margins: Record<MarginKey, number> = { winBig: 0, winTwo: 0, winOne: 0, draw: 0, lossOne: 0, lossBig: 0 };
  for (const match of all) margins[marginOf(match)] += 1;

  const allRanks = rankTeams(profiles);
  const gaps: Gap[] = [...ranks.values()]
    .filter((rank) => rank.rank > DOSSIER_GAP_RANK)
    .sort((a, b) => standingOf(a) - standingOf(b))
    .slice(0, DOSSIER_GAPS_SHOWN)
    .flatMap((rank) => {
      const best = profiles.flatMap((p) => {
        const theirs = allRanks.get(p.teamId)?.get(rank.key);
        return theirs && theirs.rank === 1 ? [{ teamId: p.teamId, value: theirs.value }] : [];
      });
      const first = best[0];
      if (!first) return [];
      const team = teamOf(first.teamId);
      return [{ rank, leader: { name: team.name, logoUrl: team.logoUrl, value: first.value }, leaders: best.length }];
    });

  const teamGoals = all.reduce((sum, m) => sum + m.goalsFor, 0);
  const players = playerLines(data, leagueId, teamGoals);
  const top = players[0];

  const byState = (state: HalfTimeState) => recordOf(all.filter((m) => halfTimeState(m) === state));

  return {
    total: recordOf(all),
    competitions,
    league,
    profile: view.profile,
    ranks,
    radar,
    field,
    average,
    race,
    halfAverages: {
      scoredFirst: half("scoredFirst"),
      scoredSecond: half("scoredSecond"),
      concededFirst: half("concededFirst"),
      concededSecond: half("concededSecond"),
    },
    margins,
    atBreak: { leading: byState("leading"), level: byState("level"), trailing: byState("trailing") },
    scorerCount: players.length,
    concededIn: all.filter((m) => m.goalsAgainst > 0).length,
    scoredThreePlus: all.filter((m) => m.goalsFor >= 3).length,
    bothScored: all.filter((m) => m.goalsFor > 0 && m.goalsAgainst > 0).length,
    defeats: matches
      .filter(({ match }) => match.outcome === "L")
      .map(({ match, id }) => ({
        id: match.id,
        kickoffAt: match.kickoffAt,
        competition: competitions.find((c) => c.competitionId === id)?.competition ?? "",
        isHome: match.isHome,
        opponent: match.opponent,
        goalsFor: match.goalsFor,
        goalsAgainst: match.goalsAgainst,
        halfTimeFor: match.halfTimeFor,
        halfTimeAgainst: match.halfTimeAgainst,
      }))
      .reverse(),
    gaps,
    players: players.slice(0, DOSSIER_PLAYERS_SHOWN),
    teamGoals,
    dependence: top && top.share >= DOSSIER_DEPENDENCE_SHARE ? top : null,
  };
}
