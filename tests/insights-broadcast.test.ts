import { describe, expect, it } from "vitest";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import { MATCH_REPORT_VERSION, type MatchReport, type PlayerMatch, type Shot, type SideStats } from "@/domain/match-stats";
import {
  buildBattles,
  buildConceding,
  buildFinishing,
  buildFormSwings,
  buildStakes,
  buildTrends,
} from "@/features/insights/broadcast";
import { initialsOf, personName } from "@/features/insights/Person";
import { buildPlayers, type ReportedMatch } from "@/features/insights/tactics";
import { displayCompetition, displayTeam } from "@/features/home/format";

/* ---------- Builders ---------- */

function side(changes: Partial<SideStats> = {}): SideStats {
  const empty = Object.fromEntries(
    [
      "possession", "xg", "xgOpenPlay", "xgSetPlay", "shots", "shotsOnTarget", "shotsInsideBox", "bigChances",
      "bigChancesMissed", "passes", "accuratePasses", "ownHalfPasses", "oppositionHalfPasses", "longBalls",
      "accurateLongBalls", "crosses", "accurateCrosses", "touchesInOppositionBox", "corners", "offsides", "tackles",
      "interceptions", "clearances", "keeperSaves", "duelsWon", "aerialsWon", "dribbles", "fouls",
    ].map((key) => [key, null]),
  ) as SideStats;
  return { ...empty, ...changes };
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
    shots: null,
    players: null,
    passPairs: null,
    lanes: null,
    momentum: null,
    substitutions: null,
    ...changes,
  };
}

function player(name: string, changes: Partial<PlayerMatch> = {}): PlayerMatch {
  return {
    id: name,
    name,
    started: true,
    minutes: 90,
    slot: null,
    average: null,
    rating: 7,
    goals: 0,
    assists: 0,
    xg: 0,
    xa: 0,
    shots: 0,
    chancesCreated: 0,
    passes: 50,
    accuratePasses: 45,
    finalThirdPasses: 0,
    touches: 60,
    boxTouches: 0,
    dribbles: 0,
    dribbleAttempts: 0,
    defensiveActions: 0,
    tackles: 0,
    interceptions: 0,
    recoveries: 0,
    duelsWon: 0,
    duelsLost: 0,
    aerialsWon: 0,
    dispossessed: 0,
    fouls: 0,
    ...changes,
  };
}

function shot(changes: Partial<Shot> = {}): Shot {
  return {
    minute: 10,
    player: "A",
    forTeam: false,
    at: { along: 0.9, across: 0.5 },
    xg: 0.1,
    situation: "open-play",
    body: "right",
    result: "missed",
    ...changes,
  };
}

let reportedId = 0;
function reported(r: MatchReport, goalsFor = 1, goalsAgainst = 0): ReportedMatch {
  reportedId += 1;
  return { id: `r${reportedId}`, opponent: `Team ${reportedId}`, kickoffAt: new Date(Date.UTC(2026, 8, reportedId)), goalsFor, goalsAgainst, report: r };
}

const row = (teamId: string, rank: number, points: number, isBarca = false): LeagueRow => ({
  teamId,
  name: teamId,
  logoUrl: null,
  isBarca,
  rank,
  points,
  played: 14,
  won: null,
  drawn: null,
  lost: null,
  goalsFor: null,
  goalsAgainst: null,
  form: null,
});

const fixture = (changes: Partial<SeasonMatch> = {}): SeasonMatch => ({
  id: "next",
  kickoffAt: new Date(Date.UTC(2026, 11, 2)),
  status: "scheduled",
  competition: "Primera Division",
  isLeague: true,
  round: null,
  opponent: { id: "atm", name: "Atleti", logoUrl: null },
  isHome: true,
  goalsFor: null,
  goalsAgainst: null,
  halfTimeFor: null,
  halfTimeAgainst: null,
  ...changes,
});

/* ---------- Stakes ---------- */

describe("buildStakes", () => {
  const table = [row("fcb", 1, 39, true), row("atm", 2, 34), row("rma", 3, 30)];

  it("says where the gap to the opponent goes after each result", () => {
    expect(buildStakes(fixture(), table)).toEqual({
      usRank: 1,
      themRank: 2,
      usPoints: 39,
      themPoints: 34,
      ifWin: 8,
      ifDraw: 5,
      ifLoss: 2,
    });
  });

  it("goes negative when Barça would end up behind", () => {
    const behind = [row("fcb", 2, 30, true), row("atm", 1, 32)];
    expect(buildStakes(fixture(), behind)?.ifLoss).toBe(-5);
  });

  it("stays quiet when the teams are too far apart for one result to matter", () => {
    const farApart = [row("fcb", 1, 45, true), row("mal", 20, 5)];
    expect(buildStakes(fixture({ opponent: { id: "mal", name: "Málaga", logoUrl: null } }), farApart)).toBeNull();
  });

  it("has nothing to say for a cup match, or an opponent outside the table", () => {
    expect(buildStakes(fixture({ isLeague: false }), table)).toBeNull();
    expect(buildStakes(fixture({ opponent: { id: "bay", name: "Bayern", logoUrl: null } }), table)).toBeNull();
    expect(buildStakes(null, table)).toBeNull();
  });
});

/* ---------- Battles ---------- */

describe("buildBattles", () => {
  // Line-up slots seen from each team: across 0 = its own left touchline.
  const at = (along: number, across: number) => ({ slot: { along, across } });

  it("puts our right winger against their left-back, the striker against a centre-back, the left winger against their right-back", () => {
    const ours = buildPlayers([
      reported(
        report({
          players: [
            player("Right Winger", at(0.75, 0.85)),
            player("Striker", at(0.9, 0.5)),
            player("Left Winger", at(0.75, 0.15)),
          ],
        }),
      ),
      reported(report({ players: [player("Right Winger", at(0.75, 0.85)), player("Striker", at(0.9, 0.5)), player("Left Winger", at(0.75, 0.15))] })),
      reported(report({ players: [player("Right Winger", at(0.75, 0.85)), player("Striker", at(0.9, 0.5)), player("Left Winger", at(0.75, 0.15))] })),
    ]);
    const theirMatch = () =>
      reported(
        report({
          players: [
            player("Their Left Back", at(0.3, 0.1)),
            player("Their Centre Back", at(0.25, 0.45)),
            player("Their Right Back", at(0.3, 0.9)),
          ],
        }),
      );
    const theirs = buildPlayers([theirMatch(), theirMatch(), theirMatch()]);
    const battles = buildBattles(ours, theirs);
    expect(battles.map((b) => [b.flank, b.ours.name, b.theirs.name])).toEqual([
      ["right", "Right Winger", "Their Left Back"],
      ["centre", "Striker", "Their Centre Back"],
      ["left", "Left Winger", "Their Right Back"],
    ]);
  });

  it("leaves out a battle when one side has nobody there", () => {
    const ours = buildPlayers([1, 2, 3].map(() => reported(report({ players: [player("Striker", at(0.9, 0.5))] }))));
    const theirs = buildPlayers([1, 2, 3].map(() => reported(report({ players: [player("Their Left Back", at(0.3, 0.1))] }))));
    expect(buildBattles(ours, theirs)).toEqual([]);
  });
});

/* ---------- Form ---------- */

describe("buildFormSwings", () => {
  /** Ten matches: the first five rate each player `before`, the last five `recent`. */
  function season(players: { name: string; before: number; recent: number; minutes?: number }[]) {
    return Array.from({ length: 10 }, (_, index) =>
      reported(
        report({
          players: players.map((p) =>
            player(p.name, { rating: index < 5 ? p.before : p.recent, minutes: index < 5 ? 90 : (p.minutes ?? 90), goals: index >= 5 ? 1 : 0 }),
          ),
        }),
      ),
    );
  }

  it("calls a player on fire when his rating rose to a good level, and counts his recent goals", () => {
    const { rising, falling } = buildFormSwings(season([{ name: "Rising", before: 7.0, recent: 7.6 }]));
    expect(falling).toEqual([]);
    expect(rising).toHaveLength(1);
    expect(rising[0]).toMatchObject({ name: "Rising", before: 7, recent: 7.6, change: 0.6, recentGoals: 5 });
  });

  it("does not call a rise to a poor rating 'on fire', or a fall to a still-excellent one 'cooling off'", () => {
    const swings = buildFormSwings(
      season([
        { name: "Poor but better", before: 6.2, recent: 6.8 },
        { name: "Still excellent", before: 8.7, recent: 8.0 },
        { name: "Slumping", before: 7.3, recent: 6.7 },
      ]),
    );
    expect(swings.rising).toEqual([]);
    expect(swings.falling.map((s) => s.name)).toEqual(["Slumping"]);
  });

  it("ignores cameos: matches under the minimum minutes don't count", () => {
    const swings = buildFormSwings(season([{ name: "Cameo", before: 7.0, recent: 8.0, minutes: 10 }]));
    expect(swings.rising).toEqual([]);
  });
});

/* ---------- Finishing ---------- */

describe("buildFinishing", () => {
  it("lists players far above or below their xG, with enough shots", () => {
    const matches = [1, 2, 3, 4].map(() =>
      reported(
        report({
          players: [
            player("Sharp", { goals: 2, xg: 0.5, shots: 4 }),
            player("Wasteful", { goals: 0, xg: 0.8, shots: 4 }),
            player("Few shots", { goals: 2, xg: 0.1, shots: 1 }),
            player("Par", { goals: 1, xg: 0.9, shots: 4 }),
          ],
        }),
      ),
    );
    const { above, below } = buildFinishing(matches);
    expect(above).toEqual([{ name: "Sharp", goals: 8, xg: 2, gap: 6, shots: 16 }]);
    expect(below).toEqual([{ name: "Wasteful", goals: 0, xg: 3.2, gap: -3.2, shots: 16 }]);
  });
});

/* ---------- Conceding ---------- */

describe("buildConceding", () => {
  it("counts goals by how the chance came, own goals apart, and finds the worst spell", () => {
    const first = reported(
      report({
        opponent: side({ xg: 1.2, shots: 10, bigChances: 2 }),
        shots: [
          shot({ result: "goal", situation: "corner", minute: 80 }),
          shot({ result: "goal", situation: "fast-break", minute: 85 }),
          shot({ result: "saved" }),
          shot({ forTeam: true, result: "goal" }),
        ],
        goals: [
          { minute: 80, addedMinute: null, forTeam: false },
          { minute: 85, addedMinute: null, forTeam: false },
          { minute: 90, addedMinute: 3, forTeam: false },
          { minute: 20, addedMinute: null, forTeam: true },
        ],
      }),
      1,
      3,
    );
    const second = reported(report({ opponent: side({ xg: 0.4, shots: 6, bigChances: 0 }), shots: [], goals: [] }), 2, 0);
    const conceding = buildConceding([first, second]);
    expect(conceding.conceded).toBe(3);
    expect(conceding.cleanSheets).toBe(1);
    expect(conceding.goalsBy).toEqual({ "open-play": 0, "fast-break": 1, "set-piece": 1, penalty: 0 });
    // The third goal had no shot behind it: an own goal.
    expect(conceding.otherGoals).toBe(1);
    expect(conceding.shots).toHaveLength(3);
    expect(conceding.xgAgainst).toBe(0.8);
    expect(conceding.xgPerShot).toBe(0.1);
    // 90+3 counts in the last spell.
    expect(conceding.worstSpell).toEqual({ from: 76, to: 90, conceded: 3 });
  });

  it("names no worst spell when two spells tie", () => {
    const m = reported(
      report({
        goals: [
          { minute: 10, addedMinute: null, forTeam: false },
          { minute: 12, addedMinute: null, forTeam: false },
          { minute: 50, addedMinute: null, forTeam: false },
          { minute: 55, addedMinute: null, forTeam: false },
        ],
      }),
      0,
      4,
    );
    expect(buildConceding([m]).worstSpell).toBeNull();
  });
});

/* ---------- Trends ---------- */

describe("buildTrends", () => {
  it("marks fewer goals conceded as better, and fewer scored as worse", () => {
    const trends = buildTrends(
      { pointsPerMatch: 3, goalsFor: 3.4, goalsAgainst: 1, xgFor: 2.75, xgAgainst: 1.01 },
      { pointsPerMatch: 2.6, goalsFor: 4.07, goalsAgainst: 1.29, xgFor: 3.22, xgAgainst: 1.17 },
    );
    expect(Object.fromEntries(trends.map((t) => [t.key, t.better]))).toEqual({
      points: true,
      goalsFor: false,
      goalsAgainst: true,
      xgFor: false,
      xgAgainst: true,
    });
  });

  it("calls a tiny move no change, not better or worse", () => {
    const trends = buildTrends(
      { pointsPerMatch: 3, goalsFor: 3.6, goalsAgainst: 1.2, xgFor: null, xgAgainst: null },
      { pointsPerMatch: 2.6, goalsFor: 3.88, goalsAgainst: 1.19, xgFor: null, xgAgainst: null },
    );
    expect(trends.find((t) => t.key === "goalsAgainst")?.better).toBeNull();
    expect(trends.find((t) => t.key === "goalsFor")?.better).toBe(false);
  });

  it("is empty before there is anything to compare with", () => {
    expect(buildTrends({ pointsPerMatch: 3, goalsFor: 1, goalsAgainst: 0, xgFor: null, xgAgainst: null }, null)).toEqual([]);
  });
});

/* ---------- Names in Hebrew ---------- */

describe("people and competitions in Hebrew", () => {
  it("writes listed names in Hebrew letters, full or short", () => {
    expect(personName("Lamine Yamal", "he")).toBe("לאמין ימאל");
    expect(personName("Lamine Yamal", "he", "short")).toBe("ימאל");
    expect(personName("Frenkie de Jong", "he", "short")).toBe("דה יונג");
    expect(personName("Eric García", "he", "short")).not.toBe(personName("Joan García", "he", "short"));
    expect(personName("Hans-Dieter Flick", "he", "short")).toBe("פליק");
  });

  it("keeps English as it is, and an unlisted name in Latin letters", () => {
    expect(personName("Lamine Yamal", "en", "short")).toBe("Yamal");
    expect(personName("Eric García", "en", "short", "E. García")).toBe("E. García");
    expect(personName("Someone New", "he")).toBe("Someone New");
  });

  it("gives faces initials in the reader's letters", () => {
    expect(initialsOf("Lamine Yamal")).toBe("LY");
    expect(initialsOf("לאמין ימאל")).toBe("לי");
  });

  it("names FotMob's competitions and clubs in Hebrew", () => {
    expect(displayCompetition("LaLiga", "he")).toBe("לה ליגה");
    expect(displayCompetition("Champions League", "he")).toBe("ליגת האלופות");
    expect(displayCompetition("LaLiga", "en")).toBe("La Liga");
    expect(displayTeam("Bayern München", "he")).toBe("באיירן מינכן");
  });
});
