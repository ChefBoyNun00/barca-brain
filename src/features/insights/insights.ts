// The Insights page's headline facts: form, table position, game state, talking points and the
// next opponent's head-to-head. The tactical analysis lives in tactics.ts. Pure functions, so
// every fact can be tested without a database.

import {
  FORM_MIN_MATCHES,
  FORM_STRIP_MATCHES,
  FORM_SWING_PPG,
  FORM_SWING_XG,
  FORM_WINDOW,
  HEAD_TO_HEAD_SHOWN,
} from "@/config/match-stats";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import type { HeadToHead, MatchReport, Meeting } from "@/domain/match-stats";
import type { MatchOutcome } from "../home/season-story";
import { getMatchOutcome } from "../home/season-story";
import type { Record3 } from "../stats/season-stats";

export type PlayedMatch = SeasonMatch & { outcome: MatchOutcome; goalsFor: number; goalsAgainst: number };

export const POINTS: Record<MatchOutcome, number> = { W: 3, D: 1, L: 0 };

/** Played matches only, oldest first. */
export function getPlayed(matches: SeasonMatch[]): PlayedMatch[] {
  return matches.flatMap((match) => {
    const outcome = getMatchOutcome(match);
    if (outcome === null || match.goalsFor === null || match.goalsAgainst === null) return [];
    return [{ ...match, outcome, goalsFor: match.goalsFor, goalsAgainst: match.goalsAgainst }];
  });
}

/**
 * True when the match with this id is Barça's most recent played match. The "last match" part of
 * Insights uses it so it never presents an older game as the latest one when newer results have no numbers.
 */
export function isLatestPlayed(matches: SeasonMatch[], id: string): boolean {
  return getPlayed(matches).at(-1)?.id === id;
}

export const mean = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

export const round = (value: number | null, places = 1): number | null =>
  value === null ? null : Math.round(value * 10 ** places) / 10 ** places;

/* ---------- Momentum: are we on the rise? ---------- */

/** Per-match averages over a stretch of matches. xG is null unless every match in it has numbers. */
export type Rates = {
  matches: number;
  pointsPerMatch: number;
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number | null;
  xgAgainst: number | null;
};

export function getRates(played: PlayedMatch[], reports: Map<string, MatchReport>): Rates {
  const withXg = played.flatMap((match) => {
    const report = reports.get(match.id);
    return report && report.team.xg !== null && report.opponent.xg !== null
      ? [{ for: report.team.xg, against: report.opponent.xg }]
      : [];
  });
  return {
    matches: played.length,
    pointsPerMatch: mean(played.map((match) => POINTS[match.outcome])) ?? 0,
    goalsFor: mean(played.map((match) => match.goalsFor)) ?? 0,
    goalsAgainst: mean(played.map((match) => match.goalsAgainst)) ?? 0,
    // xG only when every match in the stretch has it: "last 5" must not quietly mean the 3 with numbers.
    xgFor: withXg.length === played.length ? mean(withXg.map((xg) => xg.for)) : null,
    xgAgainst: withXg.length === played.length ? mean(withXg.map((xg) => xg.against)) : null,
  };
}

export type Verdict = "rising" | "steady" | "dipping" | "early";

/** Why the verdict is what it is: which measure moved. */
export type VerdictReason = "points" | "xg" | "none";

export type Momentum = {
  verdict: Verdict;
  reason: VerdictReason;
  recent: Rates;
  /** Every played match before the recent ones. Null early in the season. */
  before: Rates | null;
  /** Points per match over the last FORM_WINDOW matches, after each match (fewer at the start). */
  rolling: { match: PlayedMatch; pointsPerMatch: number }[];
  /** The newest matches, oldest first. */
  strip: PlayedMatch[];
  /** The current run: "W" 5 means five wins in a row; "unbeaten" covers draws too. */
  run: { kind: "W" | "unbeaten" | "winless"; length: number } | null;
};

/**
 * Rising or dipping compares the last FORM_WINDOW matches with every match before them, by points
 * per match first. When points barely moved, the chances created and allowed (xG) decide, because
 * they say whether the results are likely to last.
 */
export function buildMomentum(matches: SeasonMatch[], reports: Map<string, MatchReport>): Momentum {
  const played = getPlayed(matches);
  const recent = getRates(played.slice(-FORM_WINDOW), reports);
  const before = played.length >= FORM_MIN_MATCHES ? getRates(played.slice(0, -FORM_WINDOW), reports) : null;

  let verdict: Verdict = "early";
  let reason: VerdictReason = "none";
  if (before) {
    verdict = "steady";
    const pointsSwing = recent.pointsPerMatch - before.pointsPerMatch;
    const xgSwing =
      recent.xgFor !== null && recent.xgAgainst !== null && before.xgFor !== null && before.xgAgainst !== null
        ? recent.xgFor - recent.xgAgainst - (before.xgFor - before.xgAgainst)
        : null;
    // Winning every recent match is a rise even when the rate before was already high (2.6 → 3.0).
    const perfect = recent.matches === FORM_WINDOW && recent.pointsPerMatch === 3 && before.pointsPerMatch < 3;
    if (Math.abs(pointsSwing) >= FORM_SWING_PPG || perfect) {
      verdict = pointsSwing > 0 ? "rising" : "dipping";
      reason = "points";
    } else if (xgSwing !== null && Math.abs(xgSwing) >= FORM_SWING_XG) {
      verdict = xgSwing > 0 ? "rising" : "dipping";
      reason = "xg";
    }
  }

  const rolling = played.map((match, index) => ({
    match,
    pointsPerMatch:
      mean(played.slice(Math.max(0, index - FORM_WINDOW + 1), index + 1).map((m) => POINTS[m.outcome])) ?? 0,
  }));

  return { verdict, reason, recent, before, rolling, strip: played.slice(-FORM_STRIP_MATCHES), run: currentRun(played) };
}

function currentRun(played: PlayedMatch[]): Momentum["run"] {
  const newestFirst = [...played].reverse();
  const count = (test: (match: PlayedMatch) => boolean) => {
    const stop = newestFirst.findIndex((match) => !test(match));
    return stop === -1 ? newestFirst.length : stop;
  };
  const wins = count((match) => match.outcome === "W");
  if (wins >= 2) return { kind: "W", length: wins };
  const unbeaten = count((match) => match.outcome !== "L");
  if (unbeaten >= 3) return { kind: "unbeaten", length: unbeaten };
  const winless = count((match) => match.outcome !== "W");
  if (winless >= 2) return { kind: "winless", length: winless };
  return null;
}

/** Where Barça stand: the gap to the leader (or the lead over second). */
export type TableContext = {
  rank: number;
  points: number;
  played: number | null;
  /** Points ahead of second when top, or behind the leader otherwise. */
  gap: number;
  /** The team at the other end of the gap. */
  rival: string;
};

export function getTableContext(table: LeagueRow[]): TableContext | null {
  const sorted = [...table].sort((a, b) => a.rank - b.rank);
  const barca = sorted.find((row) => row.isBarca);
  if (!barca) return null;
  const leader = sorted[0];
  const second = sorted[1];
  if (barca.rank === 1) {
    if (!second) return null;
    return { rank: 1, points: barca.points, played: barca.played, gap: barca.points - second.points, rival: second.name };
  }
  if (!leader) return null;
  return { rank: barca.rank, points: barca.points, played: barca.played, gap: leader.points - barca.points, rival: leader.name };
}

/* ---------- Game state: what happens after half-time ---------- */

export type GameState = {
  /** Matches with a half-time score. */
  known: number;
  leading: Record3;
  level: Record3;
  trailing: Record3;
  /** Points won in matches Barça were losing at half-time. */
  pointsFromBehind: number;
  /** Points dropped in matches Barça were winning at half-time. */
  pointsDroppedFromAhead: number;
};

const emptyRecord = (): Record3 => ({ played: 0, wins: 0, draws: 0, losses: 0 });

export function buildGameState(matches: SeasonMatch[]): GameState {
  const state: GameState = {
    known: 0,
    leading: emptyRecord(),
    level: emptyRecord(),
    trailing: emptyRecord(),
    pointsFromBehind: 0,
    pointsDroppedFromAhead: 0,
  };
  for (const match of getPlayed(matches)) {
    if (match.halfTimeFor === null || match.halfTimeAgainst === null) continue;
    state.known += 1;
    const key =
      match.halfTimeFor > match.halfTimeAgainst ? "leading" : match.halfTimeFor < match.halfTimeAgainst ? "trailing" : "level";
    const record = state[key];
    record.played += 1;
    if (match.outcome === "W") record.wins += 1;
    else if (match.outcome === "D") record.draws += 1;
    else record.losses += 1;
    if (key === "trailing") state.pointsFromBehind += POINTS[match.outcome];
    if (key === "leading") state.pointsDroppedFromAhead += 3 - POINTS[match.outcome];
  }
  return state;
}

/* ---------- Talking points ---------- */

/** One sentence the page can say, as a dictionary key and the numbers that fill it. */
export type TalkingPoint =
  | { kind: "scoredEvery"; count: number }
  | { kind: "scoringRun"; count: number }
  | { kind: "betterChances"; count: number; total: number }
  | { kind: "mostBall"; possession: number; opponent: string }
  | { kind: "biggestXg"; xg: number; opponent: string }
  | { kind: "secondHalfTeam"; share: number }
  | { kind: "cleanSheets"; count: number; total: number };

export function buildTalkingPoints(matches: SeasonMatch[], reports: Map<string, MatchReport>): TalkingPoint[] {
  const played = getPlayed(matches);
  if (played.length === 0) return [];
  const points: TalkingPoint[] = [];

  const newestFirst = [...played].reverse();
  const blank = newestFirst.findIndex((match) => match.goalsFor === 0);
  if (blank === -1) points.push({ kind: "scoredEvery", count: played.length });
  else if (blank >= 3) points.push({ kind: "scoringRun", count: blank });

  const compared = played.flatMap((match) => {
    const report = reports.get(match.id);
    return report && report.team.xg !== null && report.opponent.xg !== null
      ? [{ match, xgFor: report.team.xg, xgAgainst: report.opponent.xg }]
      : [];
  });
  if (compared.length >= 3) {
    points.push({
      kind: "betterChances",
      count: compared.filter((line) => line.xgFor > line.xgAgainst).length,
      total: compared.length,
    });
    const biggest = compared.reduce((top, line) => (line.xgFor > top.xgFor ? line : top));
    if (biggest.match.opponent) {
      points.push({ kind: "biggestXg", xg: round(biggest.xgFor, 2) ?? 0, opponent: biggest.match.opponent.name });
    }
  }

  const withBall = played.flatMap((match) => {
    const possession = reports.get(match.id)?.team.possession;
    return typeof possession === "number" && match.opponent ? [{ possession, opponent: match.opponent.name }] : [];
  });
  if (withBall.length >= 3) {
    const most = withBall.reduce((top, line) => (line.possession > top.possession ? line : top));
    points.push({ kind: "mostBall", possession: most.possession, opponent: most.opponent });
  }

  const halves = played.filter((match) => match.halfTimeFor !== null);
  const secondHalf = halves.reduce((sum, match) => sum + match.goalsFor - (match.halfTimeFor ?? 0), 0);
  const allGoals = halves.reduce((sum, match) => sum + match.goalsFor, 0);
  if (allGoals >= 10 && secondHalf / allGoals >= 0.55) {
    points.push({ kind: "secondHalfTeam", share: Math.round((secondHalf / allGoals) * 100) });
  }

  const lastFive = played.slice(-FORM_WINDOW);
  const clean = lastFive.filter((match) => match.goalsAgainst === 0).length;
  if (clean >= 2) points.push({ kind: "cleanSheets", count: clean, total: lastFive.length });

  return points;
}

/* ---------- The next opponent ---------- */

export type HeadToHeadSummary = {
  total: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  /** The year of the oldest meeting the source lists. */
  since: number;
  latest: Meeting[];
};

/** The next scheduled match. */
export function getNextMatch(matches: SeasonMatch[], now: Date): SeasonMatch | null {
  return matches.find((match) => match.status === "scheduled" && match.kickoffAt > now) ?? null;
}

export function summariseHeadToHead(headToHead: HeadToHead | null): HeadToHeadSummary | null {
  const meetings = headToHead?.meetings ?? [];
  const oldest = meetings.at(-1);
  if (!oldest) return null;
  return {
    total: meetings.length,
    wins: meetings.filter((m) => m.goalsFor > m.goalsAgainst).length,
    draws: meetings.filter((m) => m.goalsFor === m.goalsAgainst).length,
    losses: meetings.filter((m) => m.goalsFor < m.goalsAgainst).length,
    goalsFor: meetings.reduce((sum, m) => sum + m.goalsFor, 0),
    goalsAgainst: meetings.reduce((sum, m) => sum + m.goalsAgainst, 0),
    since: oldest.kickoffAt.getUTCFullYear(),
    latest: meetings.slice(0, HEAD_TO_HEAD_SHOWN),
  };
}
