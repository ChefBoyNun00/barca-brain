// The deeper analysis behind Insights, built around the questions fans ask and rarely get a
// straight answer to: did we deserve that result, are we as good as the table says, how does the
// team change when it is ahead or behind, and who really drives the attack.
//
// Pure functions over the match reports, so every number on the page can be tested. Methods follow
// the public analytics sites (Understat, Opta Analyst, StatsBomb):
// - Shots by the same team in the same minute are one chance (a save and the rebound): the chance
//   scores if any of its shots does, so its probability is 1 − Π(1 − xG). Without this a rebound
//   would count the same opportunity twice.
// - The chances of each team are independent coin flips with those probabilities. Adding them up
//   gives the exact odds of every score, so the odds of a win, a draw and a defeat, and the expected
//   points (3 × win + 1 × draw). Own goals have no shot behind them and are left out.

import { GAME_STATE_MIN_MINUTES, GOAL_TIME_BUCKETS, MATCH_MINUTES, XG_TREND_SWING, XG_TREND_WINDOW } from "@/config/match-stats";
import type { GoalMoment, Shot } from "@/domain/match-stats";
import { mean, round } from "./insights";
import { SITUATION_GROUP, type SituationKey, type ReportedMatch } from "./tactics";

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/* ---------- Chances and the odds of each result ---------- */

/** Scoring probabilities of one team's chances: shots in the same minute merged into one chance. */
export function chancesOf(shots: Shot[], forTeam: boolean): number[] {
  const byMinute = new Map<number, number>();
  for (const shot of shots) {
    if (shot.forTeam !== forTeam) continue;
    const missAll = byMinute.get(shot.minute) ?? 1;
    byMinute.set(shot.minute, missAll * (1 - clamp01(shot.xg)));
  }
  return [...byMinute.values()].map((missAll) => 1 - missAll);
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** The odds of scoring 0, 1, 2… goals from independent chances (a Poisson-binomial distribution). */
export function goalDistribution(chances: number[]): number[] {
  let odds = [1];
  for (const p of chances) {
    const next = new Array<number>(odds.length + 1).fill(0);
    odds.forEach((chance, goals) => {
      next[goals] = (next[goals] ?? 0) + chance * (1 - p);
      next[goals + 1] = (next[goals + 1] ?? 0) + chance * p;
    });
    odds = next;
  }
  return odds;
}

export type ResultOdds = { win: number; draw: number; loss: number };

/** Win, draw and defeat odds (each 0 to 1, adding to 1) from both teams' chances. */
export function resultOdds(forChances: number[], againstChances: number[]): ResultOdds {
  const ours = goalDistribution(forChances);
  const theirs = goalDistribution(againstChances);
  let win = 0;
  let draw = 0;
  ours.forEach((pOurs, goalsFor) => {
    theirs.forEach((pTheirs, goalsAgainst) => {
      if (goalsFor > goalsAgainst) win += pOurs * pTheirs;
      else if (goalsFor === goalsAgainst) draw += pOurs * pTheirs;
    });
  });
  return { win, draw, loss: Math.max(0, 1 - win - draw) };
}

export const expectedPoints = (odds: ResultOdds) => 3 * odds.win + odds.draw;

const pointsFor = (goalsFor: number, goalsAgainst: number) => (goalsFor > goalsAgainst ? 3 : goalsFor === goalsAgainst ? 1 : 0);

/* ---------- Did we deserve it? Expected points, match by match ---------- */

export type DeservedMatch = {
  id: string;
  opponent: string;
  kickoffAt: Date;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  odds: ResultOdds;
  /** Expected points from the chances, 0 to 3. */
  xPts: number;
};

export type Deserved = {
  matches: DeservedMatch[];
  points: number;
  xPts: number;
  /** Matches the chances say Barça should have won (win odds over a half) but did not. */
  unluckiest: DeservedMatch | null;
  /** The match won with the smallest win odds. */
  luckiest: DeservedMatch | null;
};

/** Expected points for every match with a shot list. */
export function buildDeserved(matches: ReportedMatch[]): Deserved {
  const rows: DeservedMatch[] = matches.flatMap((m) => {
    const shots = m.report.shots;
    if (shots === null) return [];
    const odds = resultOdds(chancesOf(shots, true), chancesOf(shots, false));
    return [
      {
        id: m.id,
        opponent: m.opponent,
        kickoffAt: m.kickoffAt,
        goalsFor: m.goalsFor,
        goalsAgainst: m.goalsAgainst,
        points: pointsFor(m.goalsFor, m.goalsAgainst),
        odds,
        xPts: expectedPoints(odds),
      },
    ];
  });
  const notWon = rows.filter((r) => r.points < 3 && r.odds.win > 0.5).sort((a, b) => b.odds.win - a.odds.win);
  const won = rows.filter((r) => r.points === 3).sort((a, b) => a.odds.win - b.odds.win);
  return {
    matches: rows,
    points: sum(rows.map((r) => r.points)),
    xPts: sum(rows.map((r) => r.xPts)),
    unluckiest: notWon[0] ?? null,
    luckiest: won[0] && won[0].odds.win < 0.5 ? won[0] : null,
  };
}

/* ---------- The trend: chances made and allowed, match by match ---------- */

export type TrendPoint = {
  id: string;
  opponent: string;
  kickoffAt: Date;
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number;
  xgAgainst: number;
  /** Averages over this match and the ones before it, up to XG_TREND_WINDOW matches. */
  rollingFor: number;
  rollingAgainst: number;
};

export type XgTrend = {
  points: TrendPoint[];
  /** The latest rolling averages against the first full window's: is the team getting better? */
  first: { for: number; against: number } | null;
  last: { for: number; against: number } | null;
};

/** Match xG totals (the source's own team totals), with rolling averages. Oldest first. */
export function buildXgTrend(matches: ReportedMatch[], window = XG_TREND_WINDOW): XgTrend {
  const rows = [...matches]
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
    .flatMap((m) =>
      m.report.team.xg !== null && m.report.opponent.xg !== null
        ? [{ m, xgFor: m.report.team.xg, xgAgainst: m.report.opponent.xg }]
        : [],
    );
  const points = rows.map(({ m, xgFor, xgAgainst }, index) => {
    const stretch = rows.slice(Math.max(0, index - window + 1), index + 1);
    return {
      id: m.id,
      opponent: m.opponent,
      kickoffAt: m.kickoffAt,
      goalsFor: m.goalsFor,
      goalsAgainst: m.goalsAgainst,
      xgFor,
      xgAgainst,
      rollingFor: mean(stretch.map((r) => r.xgFor)) ?? 0,
      rollingAgainst: mean(stretch.map((r) => r.xgAgainst)) ?? 0,
    };
  });
  const full = points.length >= window * 2;
  const firstFull = points[window - 1];
  const latest = points[points.length - 1];
  return {
    points,
    first: full && firstFull ? { for: firstFull.rollingFor, against: firstFull.rollingAgainst } : null,
    last: full && latest ? { for: latest.rollingFor, against: latest.rollingAgainst } : null,
  };
}

/* ---------- Game state: ahead, level, behind ---------- */

export type StateKey = "leading" | "level" | "trailing";

export type StateLine = {
  state: StateKey;
  /** Minutes spent in this state, of the 90 in each match (stoppage time not counted). */
  minutes: number;
  share: number;
  goalsFor: number;
  goalsAgainst: number;
  /** Per 90 minutes in this state, from every shot's xG. Null below GAME_STATE_MIN_MINUTES. */
  xgFor: number | null;
  xgAgainst: number | null;
};

export type GameStates = { matches: number; lines: StateLine[] };

/** A goal's place on the 0–90 clock: stoppage time sits at the end of its half. */
const clockOf = (goal: GoalMoment) => Math.min(Math.max(goal.minute, 0), MATCH_MINUTES);

/**
 * The score difference a shot was taken at: goals in earlier minutes count, goals in the same
 * minute do not (a goal's own shot, and a saved shot before the rebound that went in, were both
 * taken before it).
 */
function differenceBefore(goals: GoalMoment[], minute: number) {
  return sum(goals.filter((g) => g.minute < minute).map((g) => (g.forTeam ? 1 : -1)));
}

const stateOf = (difference: number): StateKey => (difference > 0 ? "leading" : difference < 0 ? "trailing" : "level");

export function buildGameStates(matches: ReportedMatch[]): GameStates {
  const totals: Record<StateKey, { minutes: number; goalsFor: number; goalsAgainst: number; xgFor: number; xgAgainst: number }> = {
    leading: { minutes: 0, goalsFor: 0, goalsAgainst: 0, xgFor: 0, xgAgainst: 0 },
    level: { minutes: 0, goalsFor: 0, goalsAgainst: 0, xgFor: 0, xgAgainst: 0 },
    trailing: { minutes: 0, goalsFor: 0, goalsAgainst: 0, xgFor: 0, xgAgainst: 0 },
  };
  const usable = matches.filter((m) => m.report.goals !== null && m.report.shots !== null);
  for (const m of usable) {
    const goals = [...(m.report.goals ?? [])].sort((a, b) => a.minute - b.minute || (a.addedMinute ?? 0) - (b.addedMinute ?? 0));
    // Time in each state.
    let clock = 0;
    let difference = 0;
    for (const goal of goals) {
      const at = clockOf(goal);
      totals[stateOf(difference)].minutes += at - clock;
      totals[stateOf(difference)][goal.forTeam ? "goalsFor" : "goalsAgainst"] += 1;
      clock = at;
      difference += goal.forTeam ? 1 : -1;
    }
    totals[stateOf(difference)].minutes += MATCH_MINUTES - clock;
    // Chances in each state.
    for (const shot of m.report.shots ?? []) {
      const state = stateOf(differenceBefore(goals, shot.minute));
      totals[state][shot.forTeam ? "xgFor" : "xgAgainst"] += shot.xg;
    }
  }
  const allMinutes = usable.length * MATCH_MINUTES;
  const lines = (["leading", "level", "trailing"] as const).map((state) => {
    const t = totals[state];
    const enough = t.minutes >= GAME_STATE_MIN_MINUTES;
    return {
      state,
      minutes: Math.round(t.minutes),
      share: allMinutes > 0 ? Math.round((t.minutes / allMinutes) * 100) : 0,
      goalsFor: t.goalsFor,
      goalsAgainst: t.goalsAgainst,
      xgFor: enough ? round((t.xgFor / t.minutes) * 90, 2) : null,
      xgAgainst: enough ? round((t.xgAgainst / t.minutes) * 90, 2) : null,
    };
  });
  return { matches: usable.length, lines };
}

/* ---------- How Barça attack ---------- */

export type Attack = {
  matches: number;
  scored: number;
  /** Per match, from the source's match totals. */
  xgFor: number | null;
  shotsFor: number | null;
  bigChances: number | null;
  /** Average quality of a shot, from the same totals. */
  xgPerShot: number | null;
  goalsBy: Record<SituationKey, number>;
  /** Goals with no Barça shot behind them: the opponents' own goals. */
  ownGoals: number;
  shots: Shot[];
  /** Goals scored in each 15-minute spell; stoppage time counts in the spell before it. */
  spells: { from: number; to: number; scored: number }[] | null;
  /** Share of completed final-third passes down each side, 0 to 100. */
  lanes: { left: number; centre: number; right: number } | null;
  /** Matches the lanes come from (only those with FotMob's pass data). */
  laneMatches: number;
};

export function buildAttack(matches: ReportedMatch[]): Attack {
  const withShots = matches.filter((m) => m.report.shots !== null);
  const shots = withShots.flatMap((m) => (m.report.shots ?? []).filter((shot) => shot.forTeam));
  const goalsBy: Record<SituationKey, number> = { "open-play": 0, "fast-break": 0, "set-piece": 0, penalty: 0 };
  for (const shot of shots) if (shot.result === "goal") goalsBy[SITUATION_GROUP[shot.situation]] += 1;

  const timed = matches.filter((m) => m.report.goals !== null);
  const spells = GOAL_TIME_BUCKETS.map(([from, to]) => ({ from, to, scored: 0 }));
  for (const m of timed) {
    for (const goal of m.report.goals ?? []) {
      if (!goal.forTeam) continue;
      const index = GOAL_TIME_BUCKETS.findIndex(([from, to]) => goal.minute >= from && goal.minute <= to);
      const spell = spells[index === -1 ? (goal.minute < 1 ? 0 : spells.length - 1) : index];
      if (spell) spell.scored += 1;
    }
  }

  const xgValues = matches.map((m) => m.report.team.xg);
  const shotCounts = matches.map((m) => m.report.team.shots);
  const allKnown = (values: (number | null)[]): values is number[] => values.length > 0 && values.every((v) => v !== null);
  const laneTotals = matches.flatMap((m) => (m.report.lanes ? [m.report.lanes] : []));
  const lanesSum = sum(laneTotals.map((l) => l.left + l.centre + l.right));

  return {
    matches: matches.length,
    scored: sum(matches.map((m) => m.goalsFor)),
    xgFor: allKnown(xgValues) ? round(sum(xgValues) / xgValues.length, 2) : null,
    shotsFor: allKnown(shotCounts) ? round(sum(shotCounts) / shotCounts.length, 1) : null,
    bigChances: (() => {
      const values = matches.map((m) => m.report.team.bigChances);
      return allKnown(values) ? round(sum(values) / values.length, 1) : null;
    })(),
    xgPerShot:
      allKnown(xgValues) && allKnown(shotCounts) && sum(shotCounts) > 0 ? round(sum(xgValues) / sum(shotCounts), 2) : null,
    goalsBy,
    ownGoals: Math.max(0, sum(withShots.map((m) => m.goalsFor)) - sum(Object.values(goalsBy))),
    shots,
    spells: timed.length > 0 ? spells : null,
    laneMatches: laneTotals.length,
    lanes:
      lanesSum > 0
        ? (() => {
            const left = Math.round((sum(laneTotals.map((l) => l.left)) / lanesSum) * 100);
            const right = Math.round((sum(laneTotals.map((l) => l.right)) / lanesSum) * 100);
            return { left, centre: 100 - left - right, right };
          })()
        : null,
  };
}

/* ---------- One match, minute by minute ---------- */

export type RacePoint = { minute: number; xg: number };
export type RaceGoal = { minute: number; addedMinute: number | null; forTeam: boolean; scorer: string | null };

export type Race = {
  /** Running xG totals after each shot, from minute 0. */
  ours: RacePoint[];
  theirs: RacePoint[];
  goals: RaceGoal[];
  /** The longer of 90 and the last shot's minute. */
  length: number;
};

/** The xG race of one match: each team's running total of shot xG, with the goals on it. */
export function buildRace(shots: Shot[], goals: GoalMoment[]): Race {
  const ordered = [...shots].sort((a, b) => a.minute - b.minute);
  const line = (forTeam: boolean) => {
    let total = 0;
    const points: RacePoint[] = [{ minute: 0, xg: 0 }];
    for (const shot of ordered.filter((s) => s.forTeam === forTeam)) {
      total += shot.xg;
      points.push({ minute: shot.minute, xg: total });
    }
    return points;
  };
  // A scorer is named when exactly one of the team's goal shots in that minute is unclaimed.
  const goalShots = ordered.filter((s) => s.result === "goal");
  const used = new Set<Shot>();
  const raceGoals = goals.map((goal) => {
    const shot = goalShots.find((s) => !used.has(s) && s.forTeam === goal.forTeam && s.minute === clockOf(goal));
    if (shot) used.add(shot);
    return { minute: goal.minute, addedMinute: goal.addedMinute, forTeam: goal.forTeam, scorer: shot?.player ?? null };
  });
  return {
    ours: line(true),
    theirs: line(false),
    goals: raceGoals,
    length: Math.max(MATCH_MINUTES, ...ordered.map((s) => s.minute)),
  };
}

/* ---------- Who drives the attack ---------- */

export type Driver = {
  name: string;
  minutes: number;
  goals: number;
  assists: number;
  /** Per 90 minutes. */
  xg90: number;
  xa90: number;
  /** Share of all Barça's xG + xA, 0 to 100. */
  share: number;
};

/** The players behind the most chances: xG (shooting) plus xA (creating) per 90 minutes. */
export function buildDrivers(matches: ReportedMatch[], minMinutes: number, shown: number): Driver[] {
  const byPlayer = new Map<string, { name: string; minutes: number; goals: number; assists: number; xg: number; xa: number }>();
  for (const m of matches) {
    for (const p of m.report.players ?? []) {
      const entry = byPlayer.get(p.id) ?? { name: p.name, minutes: 0, goals: 0, assists: 0, xg: 0, xa: 0 };
      entry.minutes += p.minutes;
      entry.goals += p.goals;
      entry.assists += p.assists;
      entry.xg += p.xg;
      entry.xa += p.xa;
      byPlayer.set(p.id, entry);
    }
  }
  const all = [...byPlayer.values()];
  const teamTotal = sum(all.map((p) => p.xg + p.xa));
  return all
    .filter((p) => p.minutes >= minMinutes)
    .map((p) => ({
      name: p.name,
      minutes: p.minutes,
      goals: p.goals,
      assists: p.assists,
      xg90: (p.xg / p.minutes) * 90,
      xa90: (p.xa / p.minutes) * 90,
      share: teamTotal > 0 ? Math.round(((p.xg + p.xa) / teamTotal) * 100) : 0,
    }))
    .sort((a, b) => b.xg90 + b.xa90 - (a.xg90 + a.xa90))
    .slice(0, shown);
}

/* ---------- One-line verdicts ---------- */

export type OddsVerdict = "deservedWin" | "luckyWin" | "deservedMore" | "fairDefeat" | "fair";

/** What the chances say about a result. */
export function oddsVerdict(goalsFor: number, goalsAgainst: number, odds: ResultOdds): OddsVerdict {
  const points = pointsFor(goalsFor, goalsAgainst);
  if (points === 3) return odds.win >= 0.5 ? "deservedWin" : "luckyWin";
  if (odds.win >= 0.5) return "deservedMore";
  if (points === 0 && odds.loss >= 0.5) return "fairDefeat";
  return "fair";
}

/** Percentages that add up to exactly 100: the draw takes the rounding. */
export function oddsPercent(odds: ResultOdds): { win: number; draw: number; loss: number } {
  const win = Math.round(odds.win * 100);
  const loss = Math.round(odds.loss * 100);
  return { win, draw: Math.max(0, 100 - win - loss), loss };
}

export type TrendVerdict = "wider" | "narrower" | "steady";

/** Has the gap between chances made and allowed (per match) grown or shrunk since the start? */
export function trendVerdict(trend: XgTrend): { verdict: TrendVerdict; change: number } | null {
  if (!trend.first || !trend.last) return null;
  const change = trend.last.for - trend.last.against - (trend.first.for - trend.first.against);
  if (Math.abs(change) < XG_TREND_SWING) return { verdict: "steady", change };
  return { verdict: change > 0 ? "wider" : "narrower", change };
}

/* ---------- The player-of-the-season race ---------- */

export type RaceEntrant = {
  id: string;
  name: string;
  /** Running totals after each match, in match order. */
  ga: number[];
  xgxa: number[];
};

export type SeasonRace = {
  matches: { id: string; opponent: string; kickoffAt: Date }[];
  players: RaceEntrant[];
};

/** Running goals + assists and xG + xA for the leading players, match by match, oldest first. */
export function buildSeasonRace(matches: ReportedMatch[], shown: number): SeasonRace {
  const ordered = [...matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const byPlayer = new Map<string, { name: string; ga: number[]; xgxa: number[] }>();
  ordered.forEach((m, index) => {
    for (const p of m.report.players ?? []) {
      const entry = byPlayer.get(p.id) ?? { name: p.name, ga: new Array<number>(ordered.length).fill(0), xgxa: new Array<number>(ordered.length).fill(0) };
      entry.ga[index] = p.goals + p.assists;
      entry.xgxa[index] = p.xg + p.xa;
      byPlayer.set(p.id, entry);
    }
  });
  const running = (values: number[]) => {
    let total = 0;
    return values.map((v) => (total += v));
  };
  const players = [...byPlayer.entries()].map(([id, e]) => ({ id, name: e.name, ga: running(e.ga), xgxa: running(e.xgxa) }));
  const last = (values: number[]) => values.at(-1) ?? 0;
  return {
    matches: ordered.map((m) => ({ id: m.id, opponent: m.opponent, kickoffAt: m.kickoffAt })),
    players: players.sort((a, b) => last(b.ga) - last(a.ga) || last(b.xgxa) - last(a.xgxa)).slice(0, shown),
  };
}

/* ---------- Winning the ball back ---------- */

export type PressMatch = {
  id: string;
  opponent: string;
  kickoffAt: Date;
  goalsFor: number;
  goalsAgainst: number;
  /** Opponent passes per Barça tackle, interception or foul: lower = harder press. Same measure as the Fingerprints plate. */
  ppda: number;
  recoveries: number | null;
};

export type BallWinner = {
  name: string;
  minutes: number;
  /** Per 90 minutes. */
  tackles: number;
  interceptions: number;
  recoveries: number;
  /** Duels won, 0 to 100. Null with too few duels. */
  duelShare: number | null;
};

export type Pressing = {
  matches: PressMatch[];
  /** Per match. */
  recoveries: number | null;
  tackles: number | null;
  interceptions: number | null;
  /** Barça's share of all duels and of all aerial duels won in the match, 0 to 100. */
  duelShare: number | null;
  aerialShare: number | null;
  winners: BallWinner[];
};

/** `exclude`: names left out of the ball winners (the goalkeepers, who collect loose balls rather than win them). */
export function buildPressing(matches: ReportedMatch[], minMinutes: number, shown: number, exclude: Set<string> = new Set()): Pressing {
  const ordered = [...matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const rows: PressMatch[] = ordered.flatMap((m) => {
    const t = m.report.team;
    const passes = m.report.opponent.passes;
    if (passes === null || t.tackles === null || t.interceptions === null) return [];
    const actions = t.tackles + t.interceptions + (t.fouls ?? 0);
    if (actions === 0) return [];
    return [
      {
        id: m.id,
        opponent: m.opponent,
        kickoffAt: m.kickoffAt,
        goalsFor: m.goalsFor,
        goalsAgainst: m.goalsAgainst,
        ppda: passes / actions,
        recoveries: m.report.players ? sum(m.report.players.map((p) => p.recoveries)) : null,
      },
    ];
  });
  const share = (pick: (s: ReportedMatch["report"]["team"]) => number | null) => {
    const usable = ordered.filter((m) => pick(m.report.team) !== null && pick(m.report.opponent) !== null);
    const ours = sum(usable.map((m) => pick(m.report.team) ?? 0));
    const all = ours + sum(usable.map((m) => pick(m.report.opponent) ?? 0));
    return all > 0 ? Math.round((ours / all) * 100) : null;
  };
  const perMatchOf = (pick: (s: ReportedMatch["report"]["team"]) => number | null) => {
    const values = ordered.map((m) => pick(m.report.team)).filter((v): v is number => v !== null);
    return values.length > 0 ? round(sum(values) / values.length, 1) : null;
  };
  const recoveryValues = rows.map((r) => r.recoveries).filter((v): v is number => v !== null);

  const byPlayer = new Map<string, { name: string; minutes: number; tackles: number; interceptions: number; recoveries: number; won: number; lost: number }>();
  for (const m of ordered) {
    for (const p of m.report.players ?? []) {
      const e = byPlayer.get(p.id) ?? { name: p.name, minutes: 0, tackles: 0, interceptions: 0, recoveries: 0, won: 0, lost: 0 };
      e.minutes += p.minutes;
      e.tackles += p.tackles;
      e.interceptions += p.interceptions;
      e.recoveries += p.recoveries;
      e.won += p.duelsWon;
      e.lost += p.duelsLost;
      byPlayer.set(p.id, e);
    }
  }
  const per90 = (value: number, minutes: number) => (value / minutes) * 90;
  const winners = [...byPlayer.values()]
    .filter((e) => e.minutes >= minMinutes && !exclude.has(e.name))
    .map((e) => ({
      name: e.name,
      minutes: e.minutes,
      tackles: per90(e.tackles, e.minutes),
      interceptions: per90(e.interceptions, e.minutes),
      recoveries: per90(e.recoveries, e.minutes),
      duelShare: e.won + e.lost >= 20 ? Math.round((e.won / (e.won + e.lost)) * 100) : null,
    }))
    .sort((a, b) => b.tackles + b.interceptions + b.recoveries - (a.tackles + a.interceptions + a.recoveries))
    .slice(0, shown);

  return {
    matches: rows,
    recoveries: recoveryValues.length > 0 ? round(sum(recoveryValues) / recoveryValues.length, 1) : null,
    tackles: perMatchOf((s) => s.tackles),
    interceptions: perMatchOf((s) => s.interceptions),
    duelShare: share((s) => s.duelsWon),
    aerialShare: share((s) => s.aerialsWon),
    winners,
  };
}

/* ---------- Home and away, La Liga and Europe ---------- */

export type SplitKey = "home" | "away" | "league" | "europe";

export type Split = {
  key: SplitKey;
  matches: number;
  /** Per match. */
  points: number;
  xPts: number | null;
  goalsFor: number;
  goalsAgainst: number;
  xgFor: number | null;
  xgAgainst: number | null;
  possession: number | null;
};

export type MatchPlace = { isHome: boolean; isLeague: boolean; competition: string };

/** The same numbers for home, away, La Liga and the Champions League. Other cups are in home/away only. */
export function buildSplits(matches: ReportedMatch[], places: Map<string, MatchPlace>, deserved: Deserved): Split[] {
  const xPtsOf = new Map(deserved.matches.map((m) => [m.id, m.xPts]));
  const groups: { key: SplitKey; test: (p: MatchPlace) => boolean }[] = [
    { key: "home", test: (p) => p.isHome },
    { key: "away", test: (p) => !p.isHome },
    { key: "league", test: (p) => p.isLeague },
    { key: "europe", test: (p) => /champions/i.test(p.competition) },
  ];
  return groups.flatMap(({ key, test }) => {
    const group = matches.filter((m) => {
      const place = places.get(m.id);
      return place !== undefined && test(place);
    });
    if (group.length === 0) return [];
    const avg = (values: (number | null)[]) =>
      values.every((v) => v !== null) ? sum(values as number[]) / values.length : null;
    return [
      {
        key,
        matches: group.length,
        points: sum(group.map((m) => pointsFor(m.goalsFor, m.goalsAgainst))) / group.length,
        xPts: avg(group.map((m) => xPtsOf.get(m.id) ?? null)),
        goalsFor: sum(group.map((m) => m.goalsFor)) / group.length,
        goalsAgainst: sum(group.map((m) => m.goalsAgainst)) / group.length,
        xgFor: avg(group.map((m) => m.report.team.xg)),
        xgAgainst: avg(group.map((m) => m.report.opponent.xg)),
        possession: avg(group.map((m) => m.report.team.possession)),
      },
    ];
  });
}
