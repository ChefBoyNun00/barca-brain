// A team's season read from its results alone: record at home and away, when its goals come and
// go (first half or second), what happens after half-time, how it fares against the top half,
// and its form. Pure functions over the stored results, so every number on the page is testable.

import { BRAIN_FORM_MATCHES } from "@/config/insights";
import type { CompetitionResult, CompetitionStanding, ResultTeam } from "@/domain/brain";

export type Outcome = "W" | "D" | "L";
export type HalfTimeState = "leading" | "level" | "trailing";

/** One match from one team's side. */
export type TeamMatch = {
  id: string;
  kickoffAt: Date;
  isHome: boolean;
  opponent: ResultTeam;
  goalsFor: number;
  goalsAgainst: number;
  /** Null when the source gave no half-time score. */
  halfTimeFor: number | null;
  halfTimeAgainst: number | null;
  outcome: Outcome;
};

export type TeamRecord = {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
};

export type Halves = {
  /** Matches with a half-time score: the only ones the totals below count. */
  matches: number;
  scoredFirst: number;
  scoredSecond: number;
  concededFirst: number;
  concededSecond: number;
};

export type TeamProfile = {
  teamId: string;
  competitionId: string;
  matches: TeamMatch[];
  overall: TeamRecord;
  home: TeamRecord;
  away: TeamRecord;
  halves: Halves;
  /** How matches ended, by the score at half-time. */
  afterHalfTime: { [state in HalfTimeState]: TeamRecord };
  cleanSheets: number;
  failedToScore: number;
  /** Against teams in the top and bottom half of the table now; null without a table. */
  vsTopHalf: TeamRecord | null;
  vsBottomHalf: TeamRecord | null;
  /** The last BRAIN_FORM_MATCHES, and every match before them. */
  recent: TeamRecord;
  before: TeamRecord;
};

export const outcomeOf = (goalsFor: number, goalsAgainst: number): Outcome =>
  goalsFor > goalsAgainst ? "W" : goalsFor < goalsAgainst ? "L" : "D";

const POINTS: { [outcome in Outcome]: number } = { W: 3, D: 1, L: 0 };

/** One team's matches in one competition, oldest first. */
export function teamMatches(results: CompetitionResult[], teamId: string, competitionId: string): TeamMatch[] {
  return results
    .filter((r) => r.competitionId === competitionId && (r.home.id === teamId || r.away.id === teamId))
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
    .map((r) => {
      const isHome = r.home.id === teamId;
      const goalsFor = isHome ? r.homeGoals : r.awayGoals;
      const goalsAgainst = isHome ? r.awayGoals : r.homeGoals;
      const hasHalfTime = r.homeGoalsHalfTime !== null && r.awayGoalsHalfTime !== null;
      return {
        id: r.id,
        kickoffAt: r.kickoffAt,
        isHome,
        opponent: isHome ? r.away : r.home,
        goalsFor,
        goalsAgainst,
        halfTimeFor: hasHalfTime ? (isHome ? r.homeGoalsHalfTime : r.awayGoalsHalfTime) : null,
        halfTimeAgainst: hasHalfTime ? (isHome ? r.awayGoalsHalfTime : r.homeGoalsHalfTime) : null,
        outcome: outcomeOf(goalsFor, goalsAgainst),
      };
    });
}

export function recordOf(matches: TeamMatch[]): TeamRecord {
  const record: TeamRecord = { played: 0, won: 0, drawn: 0, lost: 0, points: 0, goalsFor: 0, goalsAgainst: 0 };
  for (const match of matches) {
    record.played += 1;
    record.goalsFor += match.goalsFor;
    record.goalsAgainst += match.goalsAgainst;
    record.points += POINTS[match.outcome];
    if (match.outcome === "W") record.won += 1;
    else if (match.outcome === "D") record.drawn += 1;
    else record.lost += 1;
  }
  return record;
}

/** Points per match, or null before any match. */
export const pointsPerMatch = (record: TeamRecord): number | null => (record.played === 0 ? null : record.points / record.played);

export function halfTimeState(match: TeamMatch): HalfTimeState | null {
  if (match.halfTimeFor === null || match.halfTimeAgainst === null) return null;
  return match.halfTimeFor > match.halfTimeAgainst ? "leading" : match.halfTimeFor < match.halfTimeAgainst ? "trailing" : "level";
}

export function halvesOf(matches: TeamMatch[]): Halves {
  const halves: Halves = { matches: 0, scoredFirst: 0, scoredSecond: 0, concededFirst: 0, concededSecond: 0 };
  for (const match of matches) {
    if (match.halfTimeFor === null || match.halfTimeAgainst === null) continue;
    halves.matches += 1;
    halves.scoredFirst += match.halfTimeFor;
    halves.concededFirst += match.halfTimeAgainst;
    // A source slip (a half-time score above the final one) must not become negative goals.
    halves.scoredSecond += Math.max(0, match.goalsFor - match.halfTimeFor);
    halves.concededSecond += Math.max(0, match.goalsAgainst - match.halfTimeAgainst);
  }
  return halves;
}

/**
 * Top and bottom half by today's table. A team is never its own opponent, so the halves are cut
 * from the table's size, not from the other teams'.
 */
function tableHalves(standings: CompetitionStanding[], competitionId: string): Map<string, "top" | "bottom"> | null {
  const table = standings.filter((row) => row.competitionId === competitionId);
  if (table.length < 2) return null;
  const cut = Math.floor(table.length / 2);
  return new Map(table.map((row) => [row.teamId, row.rank <= cut ? ("top" as const) : ("bottom" as const)]));
}

export function buildProfile(
  results: CompetitionResult[],
  standings: CompetitionStanding[],
  teamId: string,
  competitionId: string,
): TeamProfile {
  const matches = teamMatches(results, teamId, competitionId);
  const halves = tableHalves(standings, competitionId);
  const byState = (state: HalfTimeState) => recordOf(matches.filter((m) => halfTimeState(m) === state));
  const recent = matches.slice(-BRAIN_FORM_MATCHES);
  const before = matches.slice(0, Math.max(0, matches.length - BRAIN_FORM_MATCHES));
  return {
    teamId,
    competitionId,
    matches,
    overall: recordOf(matches),
    home: recordOf(matches.filter((m) => m.isHome)),
    away: recordOf(matches.filter((m) => !m.isHome)),
    halves: halvesOf(matches),
    afterHalfTime: { leading: byState("leading"), level: byState("level"), trailing: byState("trailing") },
    cleanSheets: matches.filter((m) => m.goalsAgainst === 0).length,
    failedToScore: matches.filter((m) => m.goalsFor === 0).length,
    vsTopHalf: halves ? recordOf(matches.filter((m) => halves.get(m.opponent.id) === "top")) : null,
    vsBottomHalf: halves ? recordOf(matches.filter((m) => halves.get(m.opponent.id) === "bottom")) : null,
    recent: recordOf(recent),
    before: recordOf(before),
  };
}

/** Every team that has played in the competition, each profiled the same way. */
export function buildAllProfiles(
  results: CompetitionResult[],
  standings: CompetitionStanding[],
  competitionId: string,
): TeamProfile[] {
  const teamIds = new Set<string>();
  for (const r of results) {
    if (r.competitionId !== competitionId) continue;
    teamIds.add(r.home.id);
    teamIds.add(r.away.id);
  }
  return [...teamIds].map((teamId) => buildProfile(results, standings, teamId, competitionId));
}
