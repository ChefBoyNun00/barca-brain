import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import type { HeadToHead, ListedMatch, MatchStats, SideStats } from "@/domain/match-stats";
import {
  bucketFor,
  buildGameState,
  buildMomentum,
  buildTactics,
  buildTalkingPoints,
  daysToAnniversary,
  getTableContext,
  parseHistoryDate,
  summariseHeadToHead,
  thisWeekInHistory,
} from "@/features/insights/insights";
import type { Database } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getHeadToHead, getSeasonMatchStats } from "@/server/db/queries/match-stats";
import { planFetches, runMatchStats } from "@/server/match-stats/run-match-stats";
import type { FetchFotmob } from "@/server/providers/fotmob/client";
import { mapHeadToHead, mapTeamFixtures, readStatNumber } from "@/server/providers/fotmob/stats-mapper";
import { createFotmobStatsProvider } from "@/server/providers/fotmob/stats-provider";
import type { MatchStatsProvider } from "@/server/providers/types";
import { createIngestedDatabase } from "./helpers/ingested-database";

const recorded = (name: string): unknown =>
  JSON.parse(readFileSync(`tests/fixtures/fotmob/${name}.json`, "utf8"));

/* ---------- Builders ---------- */

let nextId = 0;
function match(goalsFor: number, goalsAgainst: number, changes: Partial<SeasonMatch> = {}): SeasonMatch {
  nextId += 1;
  return {
    id: `m${nextId}`,
    kickoffAt: new Date(Date.UTC(2026, 7, 20 + nextId)),
    status: "finished",
    competition: "Primera Division",
    isLeague: true,
    round: null,
    opponent: { id: `o${nextId}`, name: `Opponent ${nextId}`, logoUrl: null },
    isHome: nextId % 2 === 0,
    goalsFor,
    goalsAgainst,
    halfTimeFor: null,
    halfTimeAgainst: null,
    ...changes,
  };
}

const W = () => match(2, 0);
const D = () => match(1, 1);
const L = () => match(0, 1);

function side(changes: Partial<SideStats> = {}): SideStats {
  return {
    possession: null,
    xg: null,
    xgOpenPlay: null,
    xgSetPlay: null,
    shots: null,
    shotsOnTarget: null,
    bigChances: null,
    bigChancesMissed: null,
    passes: null,
    accuratePasses: null,
    oppositionHalfPasses: null,
    touchesInOppositionBox: null,
    corners: null,
    tackles: null,
    interceptions: null,
    keeperSaves: null,
    duelsWon: null,
    fouls: null,
    ...changes,
  };
}

function stats(barca: Partial<SideStats>, opponent: Partial<SideStats> = {}, extra: Partial<MatchStats> = {}): MatchStats {
  return {
    barcaFormation: "4-3-3",
    opponentFormation: "4-4-2",
    barca: side(barca),
    opponent: side(opponent),
    goals: [],
    ...extra,
  };
}

/* ---------- FotMob mapping ---------- */

describe("FotMob match stats", () => {
  it("reads numbers in every shape FotMob sends", () => {
    expect(readStatNumber(26)).toBe(26);
    expect(readStatNumber("1.32")).toBe(1.32);
    expect(readStatNumber("185 (71%)")).toBe(185);
    expect(readStatNumber(null)).toBeNull();
    expect(readStatNumber("n/a")).toBeNull();
  });

  it("lists Barça's season from the team page, played and to come", () => {
    const listed = mapTeamFixtures(recorded("team-fixtures"));
    expect(listed.length).toBeGreaterThan(40);
    const depor = listed.find((item) => item.externalId === "5868143");
    expect(depor).toMatchObject({ barcaIsHome: false, finished: true });
    const nextAtleti = listed.find((item) => item.externalId === "5868237");
    expect(nextAtleti).toMatchObject({ barcaIsHome: true, finished: false });
  });

  const fotmob: FetchFotmob = async (path, params) => {
    if (path === "/api/data/teams") return recorded("team-fixtures");
    if (String(params.matchId) === "5868143") return recorded("match-stats-finished");
    if (String(params.matchId) === "5868237") return recorded("match-stats-next");
    throw new Error(`No recording for ${path} ${JSON.stringify(params)}`);
  };

  it("puts Barça's numbers on Barça's side when they play away", async () => {
    const warnings: string[] = [];
    const facts = await createFotmobStatsProvider(fotmob).getMatchFacts("5868143", warnings);
    expect(warnings).toEqual([]);
    // Deportivo 1–5 Barça: Barça had 74% of the ball and 2.95 xG.
    expect(facts.stats?.barca.possession).toBe(74);
    expect(facts.stats?.barca.xg).toBe(2.95);
    expect(facts.stats?.opponent.xg).toBe(1.32);
    expect(facts.stats?.barca.passes).toBe(766);
    expect(facts.stats?.barca.accuratePasses).toBe(711);
    expect(facts.stats?.barca.oppositionHalfPasses).toBe(409);
    expect(facts.stats?.barca.tackles).toBe(20);
    expect(facts.stats?.barcaFormation).toBe("4-2-3-1");
    expect(facts.stats?.opponentFormation).toBe("3-5-2");
    const goals = facts.stats?.goals ?? [];
    expect(goals.filter((goal) => goal.forBarca)).toHaveLength(5);
    expect(goals.filter((goal) => !goal.forBarca)).toHaveLength(1);
  });

  it("has no numbers for a match not yet played, only the head-to-head", async () => {
    const facts = await createFotmobStatsProvider(fotmob).getMatchFacts("5868237", []);
    expect(facts.stats).toBeNull();
    const meetings = facts.headToHead?.meetings ?? [];
    expect(meetings).toHaveLength(50);
    // FotMob's own summary for these meetings is 30–12–8.
    expect(meetings.filter((m) => m.goalsFor > m.goalsAgainst)).toHaveLength(30);
    expect(meetings.filter((m) => m.goalsFor === m.goalsAgainst)).toHaveLength(12);
    expect(meetings.filter((m) => m.goalsFor < m.goalsAgainst)).toHaveLength(8);
    expect(meetings[0]?.kickoffAt.getTime()).toBeGreaterThan(meetings[1]?.kickoffAt.getTime() ?? 0);
  });

  it("reads a head-to-head score from Barça's side either way round", () => {
    const meeting = (homeId: string, scoreStr: string) => ({
      league: { name: "LaLiga" },
      home: { id: homeId },
      away: { id: homeId === "8634" ? "1" : "8634" },
      status: { utcTime: "2025-01-01T20:00:00Z", finished: true, scoreStr },
    });
    const { meetings } = mapHeadToHead({ matches: [meeting("8634", "3 - 1"), meeting("1", "3 - 1")] });
    expect(meetings.map((m) => [m.isHome, m.goalsFor, m.goalsAgainst])).toEqual([
      [true, 3, 1],
      [false, 1, 3],
    ]);
  });
});

/* ---------- The import ---------- */

describe("planFetches", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  const listed = (id: string, kickoff: string, finished: boolean) => ({
    match: { externalId: id, kickoffAt: new Date(kickoff), barcaIsHome: true, finished } satisfies ListedMatch,
    fixtureId: `f${id}`,
  });
  const played = listed("1", "2026-11-29T15:00:00Z", true);
  const older = listed("2", "2026-11-20T15:00:00Z", true);
  const next = listed("3", "2026-12-02T20:00:00Z", false);

  it("fetches the next match's head-to-head first, then missing matches newest first", () => {
    const plan = planFetches([older, played, next], new Map(), now);
    expect(plan.map((item) => [item.externalId, item.reason])).toEqual([
      ["3", "head-to-head"],
      ["1", "stats"],
      ["2", "stats"],
    ]);
  });

  it("refetches a match once, when its first copy was taken before the numbers were final", () => {
    const early = { hasStats: true, hasHeadToHead: false, updatedAt: new Date("2026-11-29T17:30:00Z") };
    const final = { hasStats: true, hasHeadToHead: false, updatedAt: new Date("2026-11-29T22:00:00Z") };
    expect(planFetches([played], new Map([["f1", early]]), now)).toHaveLength(1);
    expect(planFetches([played], new Map([["f1", final]]), now)).toHaveLength(0);
  });

  it("keeps a fresh head-to-head, and refreshes a day-old one", () => {
    const fresh = { hasStats: false, hasHeadToHead: true, updatedAt: new Date("2026-11-30T06:00:00Z") };
    const stale = { hasStats: false, hasHeadToHead: true, updatedAt: new Date("2026-11-29T06:00:00Z") };
    expect(planFetches([next], new Map([["f3", fresh]]), now)).toHaveLength(0);
    expect(planFetches([next], new Map([["f3", stale]]), now)).toHaveLength(1);
  });

  it("stops at the per-run limit", () => {
    expect(planFetches([older, played, next], new Map(), now, 2)).toHaveLength(2);
  });
});

describe("runMatchStats", () => {
  let pg: PGlite;
  let database: Database;
  const scope = { provider: "football-data", teamExternalId: "81", season: 2026 };
  const now = new Date("2026-11-20T12:00:00Z");
  const finishedFacts = createFotmobStatsProvider(async () => recorded("match-stats-finished"));

  /** Atlético away (played 8 Nov) and Villarreal at home (22 Nov, the next match on 20 Nov). */
  function provider(getMatchFacts?: MatchStatsProvider["getMatchFacts"]): MatchStatsProvider {
    return {
      name: "fotmob",
      listBarcaMatches: async () => [
        { externalId: "a", kickoffAt: new Date("2026-11-08T20:00:00Z"), barcaIsHome: false, finished: true },
        { externalId: "v", kickoffAt: new Date("2026-11-22T13:00:00Z"), barcaIsHome: true, finished: false },
        // A friendly: no fixture of ours, so it is skipped.
        { externalId: "x", kickoffAt: new Date("2026-08-01T18:00:00Z"), barcaIsHome: true, finished: true },
      ],
      getMatchFacts:
        getMatchFacts ??
        (async (externalId, warnings) => {
          const facts = await finishedFacts.getMatchFacts("5868143", warnings);
          const headToHead: HeadToHead = { meetings: [] };
          return externalId === "v"
            ? { stats: null, headToHead: { meetings: [{ kickoffAt: new Date("2025-05-01"), competition: "LaLiga", isHome: true, goalsFor: 4, goalsAgainst: 0 }] } }
            : { ...facts, headToHead };
        }),
    };
  }

  beforeEach(async () => {
    ({ pg, database } = await createIngestedDatabase());
  });

  afterEach(async () => {
    await pg.close();
  });

  it("stores numbers for played matches and the head-to-head for the next one", async () => {
    const result = await runMatchStats({ database, provider: provider(), scope, now, sleep: async () => {} });
    expect(result.status).toBe("success");
    expect(result.saved.map((item) => item.reason).sort()).toEqual(["head-to-head", "stats"]);

    const matches = await getSeasonMatches(database, scope);
    const atletico = matches.find((m) => m.kickoffAt.toISOString() === "2026-11-08T20:00:00.000Z");
    const villarreal = matches.find((m) => m.kickoffAt.toISOString() === "2026-11-22T13:00:00.000Z");
    const stored = await getSeasonMatchStats(database, 2026);
    expect(stored.get(atletico?.id ?? "")?.barca.possession).toBe(74);
    expect(stored.has(villarreal?.id ?? "")).toBe(false);
    expect((await getHeadToHead(database, villarreal?.id ?? ""))?.meetings[0]?.goalsFor).toBe(4);
  });

  it("never wipes stored numbers with a refresh that could not read them", async () => {
    await runMatchStats({ database, provider: provider(), scope, now, sleep: async () => {} });
    await pg.query("update match_stats set updated_at = '2026-11-08T21:00:00Z'");
    const blank = provider(async () => ({ stats: null, headToHead: null }));
    await runMatchStats({ database, provider: blank, scope, now, sleep: async () => {} });
    const stored = await getSeasonMatchStats(database, 2026);
    expect([...stored.values()][0]?.barca.possession).toBe(74);
  });

  it("reports a failure when FotMob is down, and writes nothing", async () => {
    const down: MatchStatsProvider = {
      name: "fotmob",
      listBarcaMatches: async () => {
        throw new Error("FotMob is down");
      },
      getMatchFacts: async () => ({ stats: null, headToHead: null }),
    };
    const result = await runMatchStats({ database, provider: down, scope, now });
    expect(result).toMatchObject({ status: "failed", error: "FotMob is down" });
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from match_stats");
    expect(rows[0]?.n).toBe(0);
  });
});

/* ---------- Momentum ---------- */

describe("buildMomentum", () => {
  it("waits for enough matches before calling it", () => {
    const momentum = buildMomentum([W(), W(), L()], new Map());
    expect(momentum.verdict).toBe("early");
    expect(momentum.before).toBeNull();
  });

  it("calls a team rising when the last five earn clearly more points", () => {
    const momentum = buildMomentum([L(), D(), L(), D(), W(), W(), W(), W(), W()], new Map());
    expect(momentum.verdict).toBe("rising");
    expect(momentum.reason).toBe("points");
    expect(momentum.recent.pointsPerMatch).toBe(3);
    expect(momentum.run).toEqual({ kind: "W", length: 5 });
  });

  it("calls a team dipping when points fall away", () => {
    const momentum = buildMomentum([W(), W(), W(), W(), D(), L(), D(), L(), D()], new Map());
    expect(momentum.verdict).toBe("dipping");
  });

  it("lets xG decide when points are steady", () => {
    // 10 points from each five: points per match did not move.
    const matches = [W(), W(), W(), D(), L(), W(), W(), W(), D(), L()];
    const numbers = new Map(
      matches.map((m, index) => [m.id, stats({ xg: index < 5 ? 1 : 2.5 }, { xg: 1 })]),
    );
    const momentum = buildMomentum(matches, numbers);
    expect(momentum.verdict).toBe("rising");
    expect(momentum.reason).toBe("xg");
    expect(momentum.recent.xgFor).toBe(2.5);
  });

  it("holds steady when neither points nor chances moved", () => {
    const matches = [W(), W(), W(), D(), L(), W(), W(), W(), D(), L()];
    expect(buildMomentum(matches, new Map()).verdict).toBe("steady");
  });

  it("averages the rolling form over at most five matches", () => {
    const { rolling } = buildMomentum([W(), L(), W(), W(), W(), W()], new Map());
    expect(rolling.map((point) => Number(point.pointsPerMatch.toFixed(2)))).toEqual([3, 1.5, 2, 2.25, 2.4, 2.4]);
  });

  it("ignores matches not yet played", () => {
    const upcoming = match(0, 0, { status: "scheduled", goalsFor: null, goalsAgainst: null });
    expect(buildMomentum([W(), upcoming], new Map()).rolling).toHaveLength(1);
  });
});

describe("getTableContext", () => {
  const row = (name: string, rank: number, points: number, isBarca = false): LeagueRow => ({
    teamId: name,
    name,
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

  it("gives the lead over second when Barça are top", () => {
    expect(getTableContext([row("Barça", 1, 39, true), row("Atleti", 2, 34)])).toMatchObject({ rank: 1, gap: 5, rival: "Atleti" });
  });

  it("gives the gap to the leader otherwise", () => {
    expect(getTableContext([row("Madrid", 1, 40), row("Barça", 2, 37, true)])).toMatchObject({ rank: 2, gap: 3, rival: "Madrid" });
  });

  it("is null without Barça in the table", () => {
    expect(getTableContext([row("Madrid", 1, 40)])).toBeNull();
  });
});

/* ---------- Tactics ---------- */

describe("buildTactics", () => {
  it("averages only the matches that have numbers, and shares out territory and duels", () => {
    const a = W();
    const b = L();
    const c = W();
    const numbers = new Map([
      [a.id, stats({ possession: 70, xg: 2, passes: 600, accuratePasses: 540, oppositionHalfPasses: 300, duelsWon: 50, tackles: 10, interceptions: 5, xgSetPlay: 0.5 }, { xg: 0.5, oppositionHalfPasses: 100, duelsWon: 50 })],
      [b.id, stats({ possession: 60, xg: 1, passes: 400, accuratePasses: 340, oppositionHalfPasses: 100, duelsWon: 30, tackles: 20, interceptions: 5, xgSetPlay: 0 }, { xg: 1.5, oppositionHalfPasses: 100, duelsWon: 70 })],
    ]);
    const tactics = buildTactics([a, b, c], numbers);
    expect(tactics.matches).toBe(2);
    expect(tactics.averages.possession).toBe(65);
    expect(tactics.averages.xgFor).toBe(1.5);
    expect(tactics.averages.passAccuracy).toBe(88);
    expect(tactics.averages.fieldTilt).toBe(67); // 400 of 600
    expect(tactics.averages.duelsWon).toBe(40); // 80 of 200
    expect(tactics.averages.ballWins).toBe(20);
    expect(tactics.averages.setPieceShare).toBe(17); // 0.5 of 3
    expect(tactics.averages.shots).toBeNull();
    // Goals 2 + 0 from xG 2 + 1; conceded 0 + 1 from xG 0.5 + 1.5.
    expect(tactics.finishing).toEqual({ goals: 2, xg: 3 });
    expect(tactics.defending).toEqual({ conceded: 1, xg: 2 });
    expect(tactics.formations).toEqual([{ formation: "4-3-3", count: 2 }]);
    expect(tactics.perMatch.map((line) => line.xgFor)).toEqual([2, 1, null]);
  });

  it("buckets goals by spell, with stoppage time in the spell before it", () => {
    expect(bucketFor(1)).toBe(0);
    expect(bucketFor(45)).toBe(2);
    expect(bucketFor(46)).toBe(3);
    expect(bucketFor(90)).toBe(5);
    expect(bucketFor(118)).toBe(5);
    const m = W();
    const tactics = buildTactics(
      [m],
      new Map([
        [
          m.id,
          stats({}, {}, {
            goals: [
              { minute: 45, addedMinute: 2, forBarca: true },
              { minute: 90, addedMinute: 4, forBarca: false },
            ],
          }),
        ],
      ]),
    );
    expect(tactics.goalTiming?.buckets[2]).toMatchObject({ scored: 1, conceded: 0 });
    expect(tactics.goalTiming?.buckets[5]).toMatchObject({ scored: 0, conceded: 1 });
  });

  it("says nothing about timing when no match has its goals", () => {
    const m = W();
    expect(buildTactics([m], new Map([[m.id, stats({}, {}, { goals: null })]])).goalTiming).toBeNull();
    expect(buildTactics([m], new Map()).matches).toBe(0);
  });
});

describe("buildGameState", () => {
  it("records how matches ended by the half-time score", () => {
    const state = buildGameState([
      match(2, 0, { halfTimeFor: 1, halfTimeAgainst: 0 }),
      match(1, 1, { halfTimeFor: 1, halfTimeAgainst: 0 }),
      match(2, 1, { halfTimeFor: 0, halfTimeAgainst: 1 }),
      match(0, 0, { halfTimeFor: 0, halfTimeAgainst: 0 }),
      match(3, 0),
    ]);
    expect(state.known).toBe(4);
    expect(state.leading).toEqual({ played: 2, wins: 1, draws: 1, losses: 0 });
    expect(state.trailing.wins).toBe(1);
    expect(state.level.draws).toBe(1);
    expect(state.pointsFromBehind).toBe(3);
    expect(state.pointsDroppedFromAhead).toBe(2);
  });
});

describe("buildTalkingPoints", () => {
  it("notices a team that has scored in every match", () => {
    const points = buildTalkingPoints([W(), W(), D()], new Map());
    expect(points).toContainEqual({ kind: "scoredEvery", count: 3 });
  });

  it("counts the current scoring run after a blank", () => {
    const points = buildTalkingPoints([match(0, 0), W(), W(), D()], new Map());
    expect(points).toContainEqual({ kind: "scoringRun", count: 3 });
  });

  it("finds the most possession and the biggest xG, by opponent", () => {
    const matches = [W(), W(), W()];
    const numbers = new Map(matches.map((m, index) => [m.id, stats({ possession: 60 + index, xg: 1 + index }, { xg: 1.5 })]));
    const points = buildTalkingPoints(matches, numbers);
    expect(points).toContainEqual({ kind: "mostBall", possession: 62, opponent: matches[2]?.opponent?.name });
    expect(points).toContainEqual({ kind: "biggestXg", xg: 3, opponent: matches[2]?.opponent?.name });
    expect(points).toContainEqual({ kind: "betterChances", count: 2, total: 3 });
  });

  it("says nothing before a match is played", () => {
    expect(buildTalkingPoints([], new Map())).toEqual([]);
  });
});

/* ---------- History ---------- */

describe("history", () => {
  it("reads full dates and skips seasons", () => {
    expect(parseHistoryDate("29 November 1899")).toEqual({ day: 29, month: 11, year: 1899 });
    expect(parseHistoryDate("2024–25")).toBeNull();
  });

  it("counts days to an anniversary across new year", () => {
    expect(daysToAnniversary({ day: 29, month: 11 }, new Date("2026-11-30T10:00:00Z"))).toBe(-1);
    expect(daysToAnniversary({ day: 2, month: 1 }, new Date("2026-12-30T10:00:00Z"))).toBe(3);
    expect(daysToAnniversary({ day: 28, month: 12 }, new Date("2027-01-02T10:00:00Z"))).toBe(-5);
  });

  it("finds this week's moments, nearest first", () => {
    const moments = [
      { id: "far", when: "1 June 2015" },
      { id: "near", when: "29 November 1899" },
      { id: "nearer", when: "30 November 2000" },
      { id: "season", when: "2024–25" },
    ];
    const found = thisWeekInHistory(moments, new Date("2026-11-30T10:00:00Z"));
    expect(found.map((item) => [item.id, item.daysAway])).toEqual([
      ["nearer", 0],
      ["near", -1],
    ]);
  });

  it("sums up the head-to-head from Barça's side", () => {
    const next = match(0, 0, {
      status: "scheduled",
      goalsFor: null,
      goalsAgainst: null,
      opponent: { id: "atm", name: "Atleti", logoUrl: null },
    });
    const meeting = (year: number, goalsFor: number, goalsAgainst: number) => ({
      kickoffAt: new Date(Date.UTC(year, 0, 1)),
      competition: "LaLiga",
      isHome: true,
      goalsFor,
      goalsAgainst,
    });
    const summary = summariseHeadToHead(next, { meetings: [meeting(2026, 2, 1), meeting(2020, 1, 1), meeting(2015, 0, 2)] });
    expect(summary).toMatchObject({ total: 3, wins: 1, draws: 1, losses: 1, goalsFor: 3, goalsAgainst: 4, since: 2015 });
    expect(summariseHeadToHead(next, null)).toBeNull();
  });
});
