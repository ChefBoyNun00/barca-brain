import { describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import { MATCH_REPORT_VERSION, type GoalMoment, type MatchReport, type PlayerMatch, type Shot, type SideStats } from "@/domain/match-stats";
import {
  buildAttack,
  buildDeserved,
  buildDrivers,
  buildGameStates,
  buildPressing,
  buildRace,
  buildSeasonRace,
  buildSplits,
  buildXgTrend,
  chancesOf,
  expectedPoints,
  goalDistribution,
  oddsPercent,
  oddsVerdict,
  trendVerdict,
  resultOdds,
} from "@/features/insights/analysis";
import { buildMomentum, getPlayed, getRates } from "@/features/insights/insights";
import type { ReportedMatch } from "@/features/insights/tactics";

/* ---------- Builders ---------- */

function side(changes: Partial<SideStats> = {}): SideStats {
  const keys = [
    "possession", "xg", "xgOpenPlay", "xgSetPlay", "shots", "shotsOnTarget", "shotsInsideBox", "bigChances",
    "bigChancesMissed", "passes", "accuratePasses", "ownHalfPasses", "oppositionHalfPasses", "longBalls",
    "accurateLongBalls", "crosses", "accurateCrosses", "touchesInOppositionBox", "corners", "offsides", "tackles",
    "interceptions", "clearances", "keeperSaves", "duelsWon", "aerialsWon", "dribbles", "fouls",
  ];
  return { ...(Object.fromEntries(keys.map((key) => [key, null])) as SideStats), ...changes };
}

function report(changes: Partial<MatchReport> = {}): MatchReport {
  return {
    version: MATCH_REPORT_VERSION,
    formation: "4-3-3",
    opponentFormation: "4-4-2",
    coach: "Coach",
    team: side(),
    opponent: side(),
    halves: null,
    goals: [],
    shots: [],
    players: null,
    passPairs: null,
    lanes: null,
    momentum: null,
    substitutions: null,
    ...changes,
  };
}

const shot = (changes: Partial<Shot> = {}): Shot => ({
  minute: 10,
  player: "A",
  forTeam: true,
  at: { along: 0.9, across: 0.5 },
  xg: 0.1,
  situation: "open-play",
  body: "right",
  result: "missed",
  ...changes,
});

const goal = (minute: number, forTeam: boolean, addedMinute: number | null = null): GoalMoment => ({ minute, addedMinute, forTeam });

let id = 0;
function reported(r: MatchReport, goalsFor = 1, goalsAgainst = 0): ReportedMatch {
  id += 1;
  return { id: `m${id}`, opponent: `Team ${id}`, kickoffAt: new Date(Date.UTC(2026, 8, id)), goalsFor, goalsAgainst, report: r };
}

const close = (value: number, expected: number) => expect(value).toBeCloseTo(expected, 6);

/* ---------- Odds ---------- */

describe("chancesOf", () => {
  it("merges a team's shots in the same minute into one chance (a save and its rebound)", () => {
    const chances = chancesOf(
      [shot({ minute: 60, xg: 0.5 }), shot({ minute: 60, xg: 0.5 }), shot({ minute: 70, xg: 0.2 }), shot({ minute: 60, xg: 0.9, forTeam: false })],
      true,
    );
    expect(chances).toHaveLength(2);
    close(chances[0]!, 0.75);
    close(chances[1]!, 0.2);
  });
});

describe("goalDistribution and resultOdds", () => {
  it("adds up independent chances exactly", () => {
    const odds = goalDistribution([0.5, 0.5]);
    expect(odds.map((p) => Math.round(p * 100))).toEqual([25, 50, 25]);
  });

  it("gives a coin-flip match its fair odds", () => {
    const odds = resultOdds([0.5], [0.5]);
    close(odds.win, 0.25);
    close(odds.draw, 0.5);
    close(odds.loss, 0.25);
    close(expectedPoints(odds), 1.25);
  });

  it("calls a match without chances a certain draw", () => {
    const odds = resultOdds([], []);
    expect(odds).toEqual({ win: 0, draw: 1, loss: 0 });
  });
});

describe("buildDeserved", () => {
  it("compares points won with the points the chances were worth", () => {
    const dominated = reported(report({ shots: [shot({ xg: 0.9, minute: 5 }), shot({ xg: 0.9, minute: 50 })] }), 0, 0);
    const smash = reported(report({ shots: [shot({ xg: 0.05, minute: 5, result: "goal" }), shot({ xg: 0.6, minute: 40, forTeam: false })] }), 1, 0);
    const deserved = buildDeserved([dominated, smash]);
    expect(deserved.points).toBe(4);
    // 0.99 win chance → 2.97 + 0.01; and 0.05·0.4 = 0.02 win, 0.95·0.4 + 0.05·0.6 = 0.41 draw.
    close(deserved.matches[0]!.xPts, 3 * 0.99 + 0.01);
    close(deserved.matches[1]!.odds.win, 0.02);
    close(deserved.matches[1]!.odds.draw, 0.41);
    expect(deserved.unluckiest?.id).toBe(dominated.id);
    expect(deserved.luckiest?.id).toBe(smash.id);
  });

  it("skips matches without a shot list", () => {
    expect(buildDeserved([reported(report({ shots: null }))]).matches).toEqual([]);
  });
});

/* ---------- Trend ---------- */

describe("buildXgTrend", () => {
  it("averages each match with the ones just before it", () => {
    const matches = [1, 2, 3].map((xg) => reported(report({ team: side({ xg }), opponent: side({ xg: xg / 2 }) })));
    const trend = buildXgTrend(matches, 2);
    expect(trend.points.map((p) => p.rollingFor)).toEqual([1, 1.5, 2.5]);
    expect(trend.points.map((p) => p.rollingAgainst)).toEqual([0.5, 0.75, 1.25]);
    // Not two full windows yet: no first-vs-latest comparison.
    expect(trend.first).toBeNull();
  });
});

/* ---------- Game state ---------- */

describe("buildGameStates", () => {
  const oneMatch = () =>
    reported(
      report({
        goals: [goal(30, true), goal(60, false)],
        shots: [
          shot({ minute: 10, xg: 0.3 }),
          shot({ minute: 30, xg: 0.4, result: "goal" }), // taken while level: its own goal counts after it
          shot({ minute: 45, xg: 0.2, forTeam: false }),
          shot({ minute: 60, xg: 0.5, forTeam: false, result: "goal" }),
        ],
      }),
      1,
      1,
    );

  it("splits the 90 minutes, the goals and the chances by the score at the time", () => {
    const states = buildGameStates([oneMatch(), oneMatch()]);
    const level = states.lines.find((l) => l.state === "level")!;
    const leading = states.lines.find((l) => l.state === "leading")!;
    expect(level.minutes).toBe(120);
    expect(leading.minutes).toBe(60);
    expect(level.share + leading.share).toBe(100);
    expect(level.goalsFor).toBe(2);
    expect(leading.goalsAgainst).toBe(2);
    // 2 × 0.7 xG in 120 minutes level = 1.05 per 90.
    expect(level.xgFor).toBe(1.05);
    expect(level.xgAgainst).toBe(0);
    // 60 minutes ahead is too little to give a rate.
    expect(leading.xgFor).toBeNull();
  });

  it("puts a stoppage-time goal at the end of its half", () => {
    const states = buildGameStates([reported(report({ goals: [goal(45, true, 3)], shots: [] }))]);
    expect(states.lines.find((l) => l.state === "leading")?.minutes).toBe(45);
  });
});

/* ---------- Attack ---------- */

describe("buildAttack", () => {
  it("counts goals by how the chance came, and own goals apart", () => {
    const attack = buildAttack([
      reported(
        report({
          team: side({ xg: 2, shots: 10, bigChances: 3 }),
          shots: [shot({ result: "goal" }), shot({ result: "goal", situation: "corner" }), shot({ forTeam: false, result: "goal" })],
          lanes: { left: 30, centre: 20, right: 50 },
        }),
        3,
        1,
      ),
    ]);
    expect(attack.goalsBy).toEqual({ "open-play": 1, "fast-break": 0, "set-piece": 1, penalty: 0 });
    expect(attack.ownGoals).toBe(1);
    expect(attack.xgPerShot).toBe(0.2);
    expect(attack.lanes).toEqual({ left: 30, centre: 20, right: 50 });
  });
});

/* ---------- Race ---------- */

describe("buildRace", () => {
  it("runs each team's xG total and names the scorers", () => {
    const race = buildRace(
      [shot({ minute: 5, xg: 0.2 }), shot({ minute: 45, xg: 0.5, player: "Lewandowski", result: "goal" }), shot({ minute: 70, xg: 0.3, forTeam: false })],
      [goal(45, true, 2), goal(80, false)],
    );
    expect(race.ours.map((p) => p.xg)).toEqual([0, 0.2, 0.7]);
    expect(race.theirs.map((p) => p.minute)).toEqual([0, 70]);
    expect(race.goals[0]?.scorer).toBe("Lewandowski");
    // An own goal has no shot: no scorer to name.
    expect(race.goals[1]?.scorer).toBeNull();
  });
});

/* ---------- Drivers ---------- */

describe("buildDrivers", () => {
  const p = (name: string, minutes: number, xg: number, xa: number): PlayerMatch =>
    ({ id: name, name, minutes, xg, xa, goals: 0, assists: 0 }) as PlayerMatch;

  it("ranks by xG + xA per 90 and leaves out players with few minutes", () => {
    const drivers = buildDrivers([reported(report({ players: [p("A", 900, 9, 0), p("B", 900, 2, 2), p("C", 90, 5, 5)] }))], 450, 5);
    expect(drivers.map((d) => d.name)).toEqual(["A", "B"]);
    close(drivers[0]!.xg90, 0.9);
    // A has 9 of the team's 23 xG + xA.
    expect(drivers[0]!.share).toBe(39);
  });
});

/* ---------- Last 5 must mean five ---------- */

describe("getRates", () => {
  it("gives no xG when some matches in the stretch have no numbers", () => {
    const match = (n: number): SeasonMatch => ({
      id: `g${n}`,
      kickoffAt: new Date(Date.UTC(2026, 9, n)),
      status: "finished",
      competition: "Primera Division",
      isLeague: true,
      round: null,
      opponent: { id: "x", name: "X", logoUrl: null },
      isHome: true,
      goalsFor: 2,
      goalsAgainst: 0,
      halfTimeFor: null,
      halfTimeAgainst: null,
    });
    const played = getPlayed([match(1), match(2)]);
    const reports = new Map([["g1", report({ team: side({ xg: 2 }), opponent: side({ xg: 1 }) })]]);
    expect(getRates(played, reports).xgFor).toBeNull();
    expect(getRates(played.slice(0, 1), reports).xgFor).toBe(2);
  });
});

/* ---------- Verdicts ---------- */

describe("oddsVerdict and oddsPercent", () => {
  it("reads a result against its odds", () => {
    expect(oddsVerdict(2, 1, { win: 0.7, draw: 0.2, loss: 0.1 })).toBe("deservedWin");
    expect(oddsVerdict(2, 1, { win: 0.3, draw: 0.3, loss: 0.4 })).toBe("luckyWin");
    expect(oddsVerdict(1, 1, { win: 0.6, draw: 0.3, loss: 0.1 })).toBe("deservedMore");
    expect(oddsVerdict(0, 2, { win: 0.1, draw: 0.2, loss: 0.7 })).toBe("fairDefeat");
    expect(oddsVerdict(1, 1, { win: 0.3, draw: 0.4, loss: 0.3 })).toBe("fair");
  });

  it("always adds up to 100", () => {
    expect(oddsPercent({ win: 0.335, draw: 0.335, loss: 0.33 })).toEqual({ win: 34, draw: 33, loss: 33 });
  });
});

describe("trendVerdict", () => {
  it("says the gap narrowed when made minus allowed fell", () => {
    const matches = [3, 3, 3, 3, 2, 2, 2, 2].map((xg) => reported(report({ team: side({ xg }), opponent: side({ xg: 3 - xg }) })));
    const verdict = trendVerdict(buildXgTrend(matches, 4));
    expect(verdict?.verdict).toBe("narrower");
    close(verdict!.change, -2);
  });
});

describe("buildMomentum", () => {
  it("calls five wins from five a rise, even from a high rate", () => {
    const fixtures: SeasonMatch[] = Array.from({ length: 12 }, (_, i) => ({
      id: `f${i}`,
      kickoffAt: new Date(Date.UTC(2026, 8, i + 1)),
      status: "finished",
      competition: "Primera Division",
      isLeague: true,
      round: null,
      opponent: { id: "x", name: "X", logoUrl: null },
      isHome: true,
      // 6 wins and a draw before (2.71 a match), then five wins (3.0): a swing under 0.4.
      goalsFor: i === 3 ? 1 : 2,
      goalsAgainst: i === 3 ? 1 : 0,
      halfTimeFor: null,
      halfTimeAgainst: null,
    }));
    expect(buildMomentum(fixtures, new Map()).verdict).toBe("rising");
  });
});

/* ---------- Season race, pressing, splits ---------- */

describe("buildSeasonRace", () => {
  const p = (name: string, goals: number, assists: number, xg = 0, xa = 0): PlayerMatch =>
    ({ id: name, name, minutes: 90, goals, assists, xg, xa }) as PlayerMatch;

  it("keeps running totals match by match, zero when a player missed a match", () => {
    const race = buildSeasonRace(
      [reported(report({ players: [p("A", 1, 0, 0.5), p("B", 0, 1)] })), reported(report({ players: [p("A", 2, 1, 1)] }))],
      5,
    );
    expect(race.players.map((x) => x.name)).toEqual(["A", "B"]);
    expect(race.players[0]!.ga).toEqual([1, 4]);
    expect(race.players[1]!.ga).toEqual([1, 1]);
    close(race.players[0]!.xgxa[1]!, 1.5);
  });
});

describe("buildPressing", () => {
  it("measures PPDA per match the same way as the Fingerprints plate", () => {
    const pressing = buildPressing(
      [
        reported(
          report({
            team: side({ tackles: 10, interceptions: 8, fouls: 2, duelsWon: 60, aerialsWon: 10 }),
            opponent: side({ passes: 200, duelsWon: 40, aerialsWon: 10 }),
          }),
        ),
      ],
      0,
      5,
    );
    expect(pressing.matches[0]!.ppda).toBe(10);
    expect(pressing.duelShare).toBe(60);
    expect(pressing.aerialShare).toBe(50);
  });
});

describe("buildSplits", () => {
  it("splits home, away, league and Champions League", () => {
    const home = reported(report({ team: side({ xg: 2, possession: 60 }), opponent: side({ xg: 1 }) }), 2, 0);
    const away = reported(report({ team: side({ xg: 1, possession: 50 }), opponent: side({ xg: 1 }) }), 1, 1);
    const places = new Map([
      [home.id, { isHome: true, isLeague: true, competition: "Primera Division" }],
      [away.id, { isHome: false, isLeague: false, competition: "UEFA Champions League" }],
    ]);
    const splits = buildSplits([home, away], places, buildDeserved([home, away]));
    expect(splits.map((s) => s.key)).toEqual(["home", "away", "league", "europe"]);
    expect(splits.find((s) => s.key === "home")?.points).toBe(3);
    expect(splits.find((s) => s.key === "europe")?.points).toBe(1);
  });
});
