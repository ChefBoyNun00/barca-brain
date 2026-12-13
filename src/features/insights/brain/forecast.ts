// What the season's goals say comes next: one match's chances, and the rest of the league played
// out thousands of times. A simple, standard model (each side's goals follow a Poisson draw from
// how much it scores and lets in, at home and away), so it is an estimate and the page says so.
// Pure functions: the same results always give the same numbers.

import {
  FORECAST_MAX_GOALS,
  FORECAST_MIN_MATCHES,
  FORECAST_MIN_TEAM_MATCHES,
  FORECAST_PRIOR_MATCHES,
  FORECAST_SCORES_SHOWN,
  FORECAST_SEASON_RUNS,
  FORECAST_TOP_PLACES,
} from "@/config/insights";
import type { CompetitionResult, ResultTeam } from "@/domain/brain";

export type Strengths = {
  /** The competition's average goals for the home and the away side. */
  home: number;
  away: number;
  /** Expected goals when `homeId` hosts `awayId`; null when either has played too little. */
  expected: (homeId: string, awayId: string) => { home: number; away: number } | null;
};

type Tally = { scored: number; conceded: number; played: number };

const empty = (): Tally => ({ scored: 0, conceded: 0, played: 0 });

export function strengthsFrom(results: CompetitionResult[], competitionId: string): Strengths | null {
  const played = results.filter((r) => r.competitionId === competitionId);
  if (played.length < FORECAST_MIN_MATCHES) return null;
  const home = played.reduce((sum, r) => sum + r.homeGoals, 0) / played.length;
  const away = played.reduce((sum, r) => sum + r.awayGoals, 0) / played.length;
  if (home === 0 || away === 0) return null;

  const atHome = new Map<string, Tally>();
  const onRoad = new Map<string, Tally>();
  const add = (map: Map<string, Tally>, id: string, scored: number, conceded: number) => {
    const tally = map.get(id) ?? empty();
    tally.scored += scored;
    tally.conceded += conceded;
    tally.played += 1;
    map.set(id, tally);
  };
  for (const r of played) {
    add(atHome, r.home.id, r.homeGoals, r.awayGoals);
    add(onRoad, r.away.id, r.awayGoals, r.homeGoals);
  }
  const matchesOf = (id: string) => (atHome.get(id)?.played ?? 0) + (onRoad.get(id)?.played ?? 0);
  /** 1 is average. A few matches say little, so the rate leans towards the average. */
  const rate = (goals: number, matches: number, average: number) =>
    (goals + FORECAST_PRIOR_MATCHES * average) / (matches + FORECAST_PRIOR_MATCHES) / average;

  return {
    home,
    away,
    expected(homeId, awayId) {
      if (matchesOf(homeId) < FORECAST_MIN_TEAM_MATCHES || matchesOf(awayId) < FORECAST_MIN_TEAM_MATCHES) return null;
      const h = atHome.get(homeId) ?? empty();
      const a = onRoad.get(awayId) ?? empty();
      return {
        home: home * rate(h.scored, h.played, home) * rate(a.conceded, a.played, home),
        away: away * rate(a.scored, a.played, away) * rate(h.conceded, h.played, away),
      };
    },
  };
}

/** The chance of 0, 1, 2… goals, up to FORECAST_MAX_GOALS, adding up to 1. */
export function poisson(mean: number): number[] {
  const chances = [Math.exp(-mean)];
  for (let k = 1; k <= FORECAST_MAX_GOALS; k += 1) chances.push(((chances[k - 1] ?? 0) * mean) / k);
  const total = chances.reduce((sum, p) => sum + p, 0);
  return chances.map((p) => p / total);
}

export type MatchForecast = {
  /** Chances from the named team's side, 0 to 1. */
  win: number;
  draw: number;
  loss: number;
  expectedFor: number;
  expectedAgainst: number;
  scores: { goalsFor: number; goalsAgainst: number; chance: number }[];
  bothScore: number;
  threeOrMore: number;
  cleanSheet: number;
};

export function forecastMatch(strengths: Strengths, teamId: string, opponentId: string, atHome: boolean): MatchForecast | null {
  const expected = strengths.expected(atHome ? teamId : opponentId, atHome ? opponentId : teamId);
  if (!expected) return null;
  const expectedFor = atHome ? expected.home : expected.away;
  const expectedAgainst = atHome ? expected.away : expected.home;
  const ours = poisson(expectedFor);
  const theirs = poisson(expectedAgainst);

  const out = { win: 0, draw: 0, loss: 0, bothScore: 0, threeOrMore: 0, cleanSheet: 0 };
  const scores: MatchForecast["scores"] = [];
  ours.forEach((p, goalsFor) => {
    theirs.forEach((q, goalsAgainst) => {
      const chance = p * q;
      scores.push({ goalsFor, goalsAgainst, chance });
      if (goalsFor > goalsAgainst) out.win += chance;
      else if (goalsFor < goalsAgainst) out.loss += chance;
      else out.draw += chance;
      if (goalsFor > 0 && goalsAgainst > 0) out.bothScore += chance;
      if (goalsFor + goalsAgainst >= 3) out.threeOrMore += chance;
      if (goalsAgainst === 0) out.cleanSheet += chance;
    });
  });
  scores.sort((a, b) => b.chance - a.chance);
  return { ...out, expectedFor, expectedAgainst, scores: scores.slice(0, FORECAST_SCORES_SHOWN) };
}

export type RemainingMatch = { competitionId: string; kickoffAt: Date; homeId: string; awayId: string };

export type TitleChance = {
  team: ResultTeam;
  isTeam: boolean;
  points: number;
  /** Chance of finishing first, 0 to 1. */
  champion: number;
  /** Average points at the end of the season. */
  projected: number;
};

export type SeasonOutlook = {
  runs: number;
  /** Matches still to play in the whole league. */
  remaining: number;
  table: TitleChance[];
  team: TitleChance & {
    topPlaces: number;
    /** Eight seasons in ten end between these. */
    low: number;
    high: number;
    played: number;
    left: number;
  };
};

/** A small seeded generator, so a page shows the same figures until the results change. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function draw(chances: number[], random: () => number): number {
  let left = random();
  for (let goals = 0; goals < chances.length; goals += 1) {
    left -= chances[goals] ?? 0;
    if (left <= 0) return goals;
  }
  return chances.length - 1;
}

/**
 * The rest of the league played out many times. Level on points is split by goal difference then
 * goals scored (La Liga looks at the two teams' own matches first, which this leaves out).
 */
export function seasonOutlook(
  results: CompetitionResult[],
  remaining: RemainingMatch[],
  competitionId: string,
  teamId: string,
  runs = FORECAST_SEASON_RUNS,
): SeasonOutlook | null {
  const strengths = strengthsFrom(results, competitionId);
  const left = remaining.filter((m) => m.competitionId === competitionId);
  if (!strengths || left.length === 0) return null;

  const teams = new Map<string, ResultTeam>();
  for (const r of results) {
    if (r.competitionId !== competitionId) continue;
    teams.set(r.home.id, r.home);
    teams.set(r.away.id, r.away);
  }
  const ids = [...teams.keys()];
  const at = new Map(ids.map((id, i) => [id, i]));
  if (!at.has(teamId)) return null;

  const start = { points: ids.map(() => 0), difference: ids.map(() => 0), scored: ids.map(() => 0), played: ids.map(() => 0) };
  const bump = (list: number[], i: number, by: number) => {
    list[i] = (list[i] ?? 0) + by;
  };
  const record = (points: number[], difference: number[], scored: number[], h: number, a: number, hg: number, ag: number) => {
    bump(points, h, hg > ag ? 3 : hg === ag ? 1 : 0);
    bump(points, a, ag > hg ? 3 : hg === ag ? 1 : 0);
    bump(difference, h, hg - ag);
    bump(difference, a, ag - hg);
    bump(scored, h, hg);
    bump(scored, a, ag);
  };
  for (const r of results) {
    if (r.competitionId !== competitionId) continue;
    const h = at.get(r.home.id) as number;
    const a = at.get(r.away.id) as number;
    record(start.points, start.difference, start.scored, h, a, r.homeGoals, r.awayGoals);
    bump(start.played, h, 1);
    bump(start.played, a, 1);
  }

  const fixtures = left.flatMap((m) => {
    const h = at.get(m.homeId);
    const a = at.get(m.awayId);
    if (h === undefined || a === undefined) return [];
    const expected = strengths.expected(m.homeId, m.awayId) ?? strengths;
    return [{ h, a, home: poisson(expected.home), away: poisson(expected.away) }];
  });

  const random = seeded(results.length * 31 + fixtures.length);
  const me = at.get(teamId) as number;
  const champions = ids.map(() => 0);
  const totals = ids.map(() => 0);
  const mine: number[] = [];
  let top = 0;
  for (let run = 0; run < runs; run += 1) {
    const points = [...start.points];
    const difference = [...start.difference];
    const scored = [...start.scored];
    for (const f of fixtures) record(points, difference, scored, f.h, f.a, draw(f.home, random), draw(f.away, random));
    const order = ids
      .map((_, i) => i)
      .sort((a, b) => (points[b] ?? 0) - (points[a] ?? 0) || (difference[b] ?? 0) - (difference[a] ?? 0) || (scored[b] ?? 0) - (scored[a] ?? 0));
    bump(champions, order[0] as number, 1);
    if (order.indexOf(me) < FORECAST_TOP_PLACES) top += 1;
    points.forEach((p, i) => bump(totals, i, p));
    mine.push(points[me] ?? 0);
  }
  mine.sort((a, b) => a - b);

  const lineOf = (i: number): TitleChance => ({
    team: teams.get(ids[i] as string) as ResultTeam,
    isTeam: i === me,
    points: start.points[i] ?? 0,
    champion: (champions[i] ?? 0) / runs,
    projected: (totals[i] ?? 0) / runs,
  });
  const table = ids.map((_, i) => lineOf(i)).sort((a, b) => b.champion - a.champion || b.projected - a.projected);

  return {
    runs,
    remaining: fixtures.length,
    table,
    team: {
      ...lineOf(me),
      topPlaces: top / runs,
      low: mine[Math.floor(runs * 0.1)] ?? 0,
      high: mine[Math.floor(runs * 0.9)] ?? 0,
      played: start.played[me] ?? 0,
      left: fixtures.filter((f) => f.h === me || f.a === me).length,
    },
  };
}

/** A chance as a whole percentage that never claims certainty it does not have. */
export function percentOf(chance: number): string {
  if (chance > 0 && chance < 0.01) return "<1%";
  if (chance < 1 && chance > 0.99) return ">99%";
  return `${Math.round(chance * 100)}%`;
}

/**
 * Percentages for outcomes that cover everything, so what the page shows adds up to 100: rounded
 * down, then the spare points go to the largest remainders.
 */
export function percentShares(chances: number[]): string[] {
  const exact = chances.map((chance) => chance * 100);
  const whole = exact.map(Math.floor);
  const spare = Math.round(exact.reduce((sum, v) => sum + v, 0)) - whole.reduce((sum, v) => sum + v, 0);
  exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, spare)
    .forEach(({ i }) => {
      whole[i] = (whole[i] ?? 0) + 1;
    });
  return whole.map((v, i) => ((chances[i] ?? 0) > 0 && (chances[i] ?? 0) < 0.01 ? "<1%" : `${v}%`));
}
