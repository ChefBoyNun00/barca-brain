// The season's headline counts, from Barça's results in every competition we have: runs, the
// biggest win, home against away. Pure functions, so each tile on the page is testable.

import type { CompetitionResult } from "@/domain/brain";
import { halfTimeState, halvesOf, recordOf, teamMatches, type TeamMatch, type TeamRecord } from "./profile";

export type Numbers = {
  matches: TeamMatch[];
  total: TeamRecord;
  home: TeamRecord;
  away: TeamRecord;
  winRun: number;
  longestWinRun: number;
  unbeatenRun: number;
  scoringRun: number;
  cleanSheets: number;
  threeOrMore: number;
  /** Share of Barça's goals that came after half-time, 0 to 1; null without half-time scores. */
  lateShare: number | null;
  /** Points won from matches Barça were losing at half-time, and how many such matches. */
  comeback: { points: number; matches: number };
  biggestWin: TeamMatch | null;
};

/** How many of the latest matches, counting back, pass the test. */
export function currentStreak(matches: TeamMatch[], passes: (match: TeamMatch) => boolean): number {
  let count = 0;
  for (let i = matches.length - 1; i >= 0 && passes(matches[i] as TeamMatch); i -= 1) count += 1;
  return count;
}

export function longestStreak(matches: TeamMatch[], passes: (match: TeamMatch) => boolean): number {
  let best = 0;
  let run = 0;
  for (const match of matches) {
    run = passes(match) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function seasonNumbers(results: CompetitionResult[], teamId: string): Numbers | null {
  const competitions = [...new Set(results.map((r) => r.competitionId))];
  const matches = competitions
    .flatMap((id) => teamMatches(results, teamId, id))
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  if (matches.length === 0) return null;
  const won = (m: TeamMatch) => m.outcome === "W";
  const halves = halvesOf(matches);
  const halfGoals = halves.scoredFirst + halves.scoredSecond;
  const behind = recordOf(matches.filter((m) => halfTimeState(m) === "trailing"));
  const margin = (m: TeamMatch) => m.goalsFor - m.goalsAgainst;
  return {
    matches,
    total: recordOf(matches),
    home: recordOf(matches.filter((m) => m.isHome)),
    away: recordOf(matches.filter((m) => !m.isHome)),
    winRun: currentStreak(matches, won),
    longestWinRun: longestStreak(matches, won),
    unbeatenRun: currentStreak(matches, (m) => m.outcome !== "L"),
    scoringRun: currentStreak(matches, (m) => m.goalsFor > 0),
    cleanSheets: matches.filter((m) => m.goalsAgainst === 0).length,
    threeOrMore: matches.filter((m) => m.goalsFor >= 3).length,
    lateShare: halfGoals === 0 ? null : halves.scoredSecond / halfGoals,
    comeback: { points: behind.points, matches: behind.played },
    biggestWin:
      [...matches].filter(won).sort((a, b) => margin(b) - margin(a) || b.goalsFor - a.goalsFor || b.kickoffAt.getTime() - a.kickoffAt.getTime())[0] ?? null,
  };
}
