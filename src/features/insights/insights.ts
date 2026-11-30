// Everything the Insights page says, worked out from the season's matches, FotMob's team numbers
// and the table. Pure functions, so every fact can be tested without a database.

import {
  FORM_MIN_MATCHES,
  FORM_STRIP_MATCHES,
  FORM_SWING_PPG,
  FORM_SWING_XG,
  FORM_WINDOW,
  GOAL_TIME_BUCKETS,
  HEAD_TO_HEAD_SHOWN,
  HISTORY_WINDOW_DAYS,
} from "@/config/match-stats";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import type { HeadToHead, MatchStats, Meeting, SideStats } from "@/domain/match-stats";
import type { MatchOutcome } from "../home/season-story";
import { getMatchOutcome } from "../home/season-story";
import type { Record3 } from "../stats/season-stats";

export type PlayedMatch = SeasonMatch & { outcome: MatchOutcome; goalsFor: number; goalsAgainst: number };

const POINTS: Record<MatchOutcome, number> = { W: 3, D: 1, L: 0 };

/** Played matches only, oldest first. */
export function getPlayed(matches: SeasonMatch[]): PlayedMatch[] {
  return matches.flatMap((match) => {
    const outcome = getMatchOutcome(match);
    if (outcome === null || match.goalsFor === null || match.goalsAgainst === null) return [];
    return [{ ...match, outcome, goalsFor: match.goalsFor, goalsAgainst: match.goalsAgainst }];
  });
}

const mean = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

const round = (value: number | null, places = 1): number | null =>
  value === null ? null : Math.round(value * 10 ** places) / 10 ** places;

/* ---------- Momentum: are we on the rise? ---------- */

/** Per-match averages over a stretch of matches. xG is null when no match in it has numbers. */
export type Rates = {
  matches: number;
  pointsPerMatch: number;
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number | null;
  xgAgainst: number | null;
};

export function getRates(played: PlayedMatch[], stats: Map<string, MatchStats>): Rates {
  const withXg = played.flatMap((match) => {
    const numbers = stats.get(match.id);
    return numbers && numbers.barca.xg !== null && numbers.opponent.xg !== null
      ? [{ for: numbers.barca.xg, against: numbers.opponent.xg }]
      : [];
  });
  return {
    matches: played.length,
    pointsPerMatch: mean(played.map((match) => POINTS[match.outcome])) ?? 0,
    goalsFor: mean(played.map((match) => match.goalsFor)) ?? 0,
    goalsAgainst: mean(played.map((match) => match.goalsAgainst)) ?? 0,
    xgFor: mean(withXg.map((xg) => xg.for)),
    xgAgainst: mean(withXg.map((xg) => xg.against)),
  };
}

export type Verdict = "rising" | "steady" | "dipping" | "early";

/** Why the verdict is what it is: which measure moved, and by how much. */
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
export function buildMomentum(matches: SeasonMatch[], stats: Map<string, MatchStats>): Momentum {
  const played = getPlayed(matches);
  const recentMatches = played.slice(-FORM_WINDOW);
  const earlier = played.slice(0, -FORM_WINDOW);
  const recent = getRates(recentMatches, stats);
  const before = played.length >= FORM_MIN_MATCHES ? getRates(earlier, stats) : null;

  let verdict: Verdict = "early";
  let reason: VerdictReason = "none";
  if (before) {
    verdict = "steady";
    const pointsSwing = recent.pointsPerMatch - before.pointsPerMatch;
    const xgSwing =
      recent.xgFor !== null && recent.xgAgainst !== null && before.xgFor !== null && before.xgAgainst !== null
        ? recent.xgFor - recent.xgAgainst - (before.xgFor - before.xgAgainst)
        : null;
    if (Math.abs(pointsSwing) >= FORM_SWING_PPG) {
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

  return {
    verdict,
    reason,
    recent,
    before,
    rolling,
    strip: played.slice(-FORM_STRIP_MATCHES),
    run: currentRun(played),
  };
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

/* ---------- Tactics: how Barça play ---------- */

export type TacticalAverages = {
  possession: number | null;
  xgFor: number | null;
  xgAgainst: number | null;
  shots: number | null;
  shotsAgainst: number | null;
  shotsOnTarget: number | null;
  bigChances: number | null;
  /** Accurate passes as a share of all passes, 0 to 100. */
  passAccuracy: number | null;
  /** Barça's share of the passes played in an opponent's half, 0 to 100: who owned the territory. */
  fieldTilt: number | null;
  boxTouches: number | null;
  /** Barça's share of all duels won in the match, 0 to 100. */
  duelsWon: number | null;
  /** Tackles plus interceptions per match. */
  ballWins: number | null;
  /** The share of Barça's xG that came from set pieces, 0 to 100. */
  setPieceShare: number | null;
};

export type MatchLine = {
  match: PlayedMatch;
  xgFor: number | null;
  xgAgainst: number | null;
  possession: number | null;
};

export type Tactics = {
  /** Played matches that have numbers. Everything below is about these only. */
  matches: number;
  averages: TacticalAverages;
  /** Goals scored minus xG: above zero means finishing better than the chances suggest. */
  finishing: { goals: number; xg: number } | null;
  /** xG against minus goals conceded: above zero means conceding less than the chances allowed. */
  defending: { conceded: number; xg: number } | null;
  formations: { formation: string; count: number }[];
  perMatch: MatchLine[];
  goalTiming: { matches: number; buckets: { from: number; to: number; scored: number; conceded: number }[] } | null;
};

const sumPair = (
  lines: { barca: SideStats; opponent: SideStats }[],
  pick: (side: SideStats) => number | null,
): { barca: number; opponent: number } | null => {
  const usable = lines.filter((line) => pick(line.barca) !== null && pick(line.opponent) !== null);
  if (usable.length === 0) return null;
  return usable.reduce(
    (total, line) => ({
      barca: total.barca + (pick(line.barca) ?? 0),
      opponent: total.opponent + (pick(line.opponent) ?? 0),
    }),
    { barca: 0, opponent: 0 },
  );
};

const share = (pair: { barca: number; opponent: number } | null): number | null =>
  pair && pair.barca + pair.opponent > 0 ? (pair.barca / (pair.barca + pair.opponent)) * 100 : null;

const averageOf = (sides: SideStats[], pick: (side: SideStats) => number | null) =>
  mean(sides.flatMap((side) => (pick(side) === null ? [] : [pick(side) as number])));

/** Which goal-timing bucket a minute falls in. Stoppage time stays in its half's last bucket. */
export function bucketFor(minute: number): number {
  const index = GOAL_TIME_BUCKETS.findIndex(([from, to]) => minute >= from && minute <= to);
  if (index !== -1) return index;
  return minute < 1 ? 0 : GOAL_TIME_BUCKETS.length - 1;
}

export function buildTactics(matches: SeasonMatch[], stats: Map<string, MatchStats>): Tactics {
  const played = getPlayed(matches);
  const withStats = played.flatMap((match) => {
    const numbers = stats.get(match.id);
    return numbers ? [{ match, ...numbers }] : [];
  });
  const barca = withStats.map((line) => line.barca);
  const opponent = withStats.map((line) => line.opponent);

  const passes = withStats.filter((line) => line.barca.passes && line.barca.accuratePasses !== null);
  const passTotal = passes.reduce((sum, line) => sum + (line.barca.passes ?? 0), 0);
  const accurate = passes.reduce((sum, line) => sum + (line.barca.accuratePasses ?? 0), 0);

  const ballWins = mean(
    barca.flatMap((side) =>
      side.tackles === null || side.interceptions === null ? [] : [side.tackles + side.interceptions],
    ),
  );
  const setPiece = withStats.filter((line) => line.barca.xgSetPlay !== null && line.barca.xg);
  const setPieceXg = setPiece.reduce((sum, line) => sum + (line.barca.xgSetPlay ?? 0), 0);
  const setPieceTotal = setPiece.reduce((sum, line) => sum + (line.barca.xg ?? 0), 0);

  const averages: TacticalAverages = {
    possession: round(averageOf(barca, (side) => side.possession), 0),
    xgFor: round(averageOf(barca, (side) => side.xg), 2),
    xgAgainst: round(averageOf(opponent, (side) => side.xg), 2),
    shots: round(averageOf(barca, (side) => side.shots)),
    shotsAgainst: round(averageOf(opponent, (side) => side.shots)),
    shotsOnTarget: round(averageOf(barca, (side) => side.shotsOnTarget)),
    bigChances: round(averageOf(barca, (side) => side.bigChances)),
    passAccuracy: passTotal > 0 ? round((accurate / passTotal) * 100, 0) : null,
    fieldTilt: round(share(sumPair(withStats, (side) => side.oppositionHalfPasses)), 0),
    boxTouches: round(averageOf(barca, (side) => side.touchesInOppositionBox), 0),
    duelsWon: round(share(sumPair(withStats, (side) => side.duelsWon)), 0),
    ballWins: round(ballWins),
    setPieceShare: setPieceTotal > 0 ? round((setPieceXg / setPieceTotal) * 100, 0) : null,
  };

  const xgMatches = withStats.filter((line) => line.barca.xg !== null);
  const finishing =
    xgMatches.length > 0
      ? {
          goals: xgMatches.reduce((sum, line) => sum + line.match.goalsFor, 0),
          xg: round(xgMatches.reduce((sum, line) => sum + (line.barca.xg ?? 0), 0), 1) ?? 0,
        }
      : null;
  const xgaMatches = withStats.filter((line) => line.opponent.xg !== null);
  const defending =
    xgaMatches.length > 0
      ? {
          conceded: xgaMatches.reduce((sum, line) => sum + line.match.goalsAgainst, 0),
          xg: round(xgaMatches.reduce((sum, line) => sum + (line.opponent.xg ?? 0), 0), 1) ?? 0,
        }
      : null;

  const formationCounts = new Map<string, number>();
  for (const line of withStats) {
    if (line.barcaFormation) {
      formationCounts.set(line.barcaFormation, (formationCounts.get(line.barcaFormation) ?? 0) + 1);
    }
  }
  const formations = [...formationCounts.entries()]
    .map(([formation, count]) => ({ formation, count }))
    .sort((a, b) => b.count - a.count || a.formation.localeCompare(b.formation));

  const timed = withStats.filter((line) => line.goals !== null);
  const buckets = GOAL_TIME_BUCKETS.map(([from, to]) => ({ from, to, scored: 0, conceded: 0 }));
  for (const line of timed) {
    for (const goal of line.goals ?? []) {
      const bucket = buckets[bucketFor(goal.minute)];
      if (!bucket) continue;
      if (goal.forBarca) bucket.scored += 1;
      else bucket.conceded += 1;
    }
  }

  return {
    matches: withStats.length,
    averages,
    finishing,
    defending,
    formations,
    perMatch: played.map((match) => {
      const numbers = stats.get(match.id);
      return {
        match,
        xgFor: numbers?.barca.xg ?? null,
        xgAgainst: numbers?.opponent.xg ?? null,
        possession: numbers?.barca.possession ?? null,
      };
    }),
    goalTiming: timed.length > 0 ? { matches: timed.length, buckets } : null,
  };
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
      match.halfTimeFor > match.halfTimeAgainst
        ? "leading"
        : match.halfTimeFor < match.halfTimeAgainst
          ? "trailing"
          : "level";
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

export function buildTalkingPoints(matches: SeasonMatch[], stats: Map<string, MatchStats>): TalkingPoint[] {
  const played = getPlayed(matches);
  if (played.length === 0) return [];
  const points: TalkingPoint[] = [];

  const newestFirst = [...played].reverse();
  const blank = newestFirst.findIndex((match) => match.goalsFor === 0);
  if (blank === -1) points.push({ kind: "scoredEvery", count: played.length });
  else if (blank >= 3) points.push({ kind: "scoringRun", count: blank });

  const compared = played.flatMap((match) => {
    const numbers = stats.get(match.id);
    return numbers && numbers.barca.xg !== null && numbers.opponent.xg !== null
      ? [{ match, numbers, xgFor: numbers.barca.xg, xgAgainst: numbers.opponent.xg }]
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
    const possession = stats.get(match.id)?.barca.possession;
    return typeof possession === "number" && match.opponent
      ? [{ possession, opponent: match.opponent.name }]
      : [];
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

/* ---------- History ---------- */

export type HeadToHeadSummary = {
  opponent: string;
  kickoffAt: Date;
  isHome: boolean;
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

export function summariseHeadToHead(next: SeasonMatch, headToHead: HeadToHead | null): HeadToHeadSummary | null {
  const meetings = headToHead?.meetings ?? [];
  const oldest = meetings.at(-1);
  if (!next.opponent || !oldest) return null;
  return {
    opponent: next.opponent.name,
    kickoffAt: next.kickoffAt,
    isHome: next.isHome,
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

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

/** "29 November 1899" → that date. Seasons like "2024–25" have no day, so they give null. */
export function parseHistoryDate(when: string): { day: number; month: number; year: number } | null {
  const match = /^(\d{1,2}) ([a-z]+) (\d{4})$/i.exec(when.trim());
  if (!match) return null;
  const month = MONTHS.indexOf(match[2]?.toLowerCase() ?? "") + 1;
  if (month === 0) return null;
  return { day: Number(match[1]), month, year: Number(match[3]) };
}

/**
 * Days from today to the anniversary in this year, ignoring the year it happened:
 * 0 is today, -2 two days ago, 3 in three days. Wraps around new year.
 */
export function daysToAnniversary(date: { day: number; month: number }, now: Date): number {
  const year = now.getUTCFullYear();
  const today = Date.UTC(year, now.getUTCMonth(), now.getUTCDate());
  const candidates = [year - 1, year, year + 1].map((y) => (Date.UTC(y, date.month - 1, date.day) - today) / 86_400_000);
  return candidates.reduce((best, days) => (Math.abs(days) < Math.abs(best) ? days : best));
}

/** Items whose date falls within HISTORY_WINDOW_DAYS of today, nearest first. */
export function thisWeekInHistory<T extends { when: string }>(items: readonly T[], now: Date): (T & { daysAway: number; year: number })[] {
  return items
    .flatMap((item) => {
      const date = parseHistoryDate(item.when);
      if (!date) return [];
      const daysAway = daysToAnniversary(date, now);
      return Math.abs(daysAway) <= HISTORY_WINDOW_DAYS ? [{ ...item, daysAway, year: date.year }] : [];
    })
    .sort((a, b) => Math.abs(a.daysAway) - Math.abs(b.daysAway) || a.year - b.year);
}
