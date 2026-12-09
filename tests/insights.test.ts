import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import {
  MATCH_REPORT_VERSION,
  type ListedMatch,
  type MatchReport,
  type PlayerMatch,
  type Shot,
  type SideStats,
} from "@/domain/match-stats";
import {
  buildGameState,
  buildMomentum,
  buildTalkingPoints,
  getTableContext,
  isLatestPlayed,
  summariseHeadToHead,
} from "@/features/insights/insights";
import { shortNames } from "@/features/insights/pitch";
import {
  buildCoach,
  buildPlayers,
  buildShape,
  buildStyle,
  chanceMix,
  positionOf,
  roleShift,
  type ReportedMatch,
} from "@/features/insights/tactics";
import type { Database } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getNextMatchFacts, getScoutedMatches, getSeasonReports } from "@/server/db/queries/match-stats";
import { planFetches, planScouting, runMatchStats } from "@/server/match-stats/run-match-stats";
import type { FetchFotmob } from "@/server/providers/fotmob/client";
import { mapHeadToHead, mapTeamFixtures, readStatAttempts, readStatNumber } from "@/server/providers/fotmob/stats-mapper";
import { createFotmobStatsProvider } from "@/server/providers/fotmob/stats-provider";
import type { MatchStatsProvider } from "@/server/providers/types";
import { createIngestedDatabase } from "./helpers/ingested-database";

const recorded = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/fotmob/${name}.json`, "utf8"));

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
    forTeam: true,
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

/* ---------- FotMob mapping ---------- */

describe("FotMob numbers", () => {
  it("reads numbers in every shape FotMob sends", () => {
    expect(readStatNumber(26)).toBe(26);
    expect(readStatNumber("1.32")).toBe(1.32);
    expect(readStatNumber("185 (71%)")).toBe(185);
    expect(readStatNumber(null)).toBeNull();
    expect(readStatAttempts("18 (75%)")).toBe(24);
    expect(readStatAttempts("0 (0%)")).toBe(0);
    expect(readStatAttempts("12")).toBeNull();
  });

  it("lists a team's season from its own side", () => {
    const listed = mapTeamFixtures(recorded("team-fixtures"), 8634);
    const depor = listed.find((item) => item.externalId === "5868143");
    expect(depor).toMatchObject({ isHome: false, finished: true, goalsFor: 5, goalsAgainst: 1, competition: "LaLiga" });
    expect(depor?.opponent.externalId).toBe("9783");
    expect(listed.find((item) => item.externalId === "5868237")).toMatchObject({ isHome: true, finished: false, goalsFor: null });
  });
});

describe("FotMob match report", () => {
  const fotmob: FetchFotmob = async (path, params) => {
    if (path === "/api/data/teams") return recorded("team-fixtures");
    if (path === "/api/data/passNetwork") return recorded("pass-network");
    if (String(params.matchId) === "5868143") return recorded("match-stats-finished");
    if (String(params.matchId) === "5868237") return recorded("match-stats-next");
    throw new Error(`No recording for ${path} ${JSON.stringify(params)}`);
  };
  const facts = (played: boolean, matchExternalId = "5868143") =>
    createFotmobStatsProvider(fotmob).getMatchFacts({ matchExternalId, teamExternalId: "8634", played }, []);

  it("puts Barça's numbers on Barça's side when they play away", async () => {
    const { report: r } = await facts(true);
    expect(r?.team.possession).toBe(74);
    expect(r?.team.xg).toBe(2.95);
    expect(r?.opponent.xg).toBe(1.32);
    expect(r?.team.longBalls).toBe(24);
    expect(r?.team.accurateLongBalls).toBe(18);
    expect(r?.formation).toBe("4-2-3-1");
    expect(r?.opponentFormation).toBe("3-5-2");
    expect(r?.coach).toBe("Hans-Dieter Flick");
    expect(r?.halves?.first.team.xg).toBe(1.22);
    expect(r?.halves?.second.team.xg).toBe(1.73);
    expect(r?.goals?.filter((goal) => goal.forTeam)).toHaveLength(5);
    expect(r?.momentum).toHaveLength(6);
  });

  it("puts a right winger on the right in every source: slot, average position and shots", async () => {
    const { report: r } = await facts(true);
    const yamal = r?.players?.find((p) => p.name === "Lamine Yamal");
    expect(yamal?.slot?.across).toBeGreaterThan(0.7);
    expect(yamal?.average?.across).toBeGreaterThan(0.6);
    expect(yamal).toMatchObject({ goals: 1, assists: 2, started: true, minutes: 90 });
    const goal = r?.shots?.find((s) => s.player === "Lamine Yamal" && s.result === "goal");
    expect(goal?.at.across).toBeGreaterThan(0.6);
    expect(goal?.at.along).toBeGreaterThan(0.8);
    // Only Barça's players are kept.
    expect(r?.players?.some((p) => p.name.startsWith("Pierre"))).toBe(false);
  });

  it("reads who passes to whom, the lanes and the substitutions", async () => {
    const { report: r } = await facts(true);
    expect(r?.passPairs?.[0]).toEqual({ from: "Pedri", to: "Frenkie de Jong", count: 21 });
    const lanes = r?.lanes;
    expect((lanes?.left ?? 0) + (lanes?.centre ?? 0) + (lanes?.right ?? 0)).toBeGreaterThan(100);
    expect(r?.substitutions?.[0]).toEqual({ minute: 57, on: "Gavi", off: "João Cancelo", reason: "tactical" });
    expect(r?.substitutions?.filter((sub) => sub.reason === "injury")).toHaveLength(2);
  });

  it("still reports a match without a pass network, just without its shape", async () => {
    const noNetwork: FetchFotmob = async (path, params) => {
      if (path === "/api/data/passNetwork") throw new Error("HTTP 404");
      return fotmob(path, params);
    };
    const warnings: string[] = [];
    const { report: r } = await createFotmobStatsProvider(noNetwork).getMatchFacts(
      { matchExternalId: "5868143", teamExternalId: "8634", played: true },
      warnings,
    );
    expect(r?.team.possession).toBe(74);
    expect(r?.passPairs).toBeNull();
    expect(r?.players?.every((p) => p.average === null)).toBe(true);
    expect(warnings).toEqual(["FotMob match 5868143: no pass network"]);
  });

  it("has no report for a match not yet played, only the head-to-head", async () => {
    const { report: r, headToHead } = await facts(false, "5868237");
    expect(r).toBeNull();
    const meetings = headToHead?.meetings ?? [];
    expect(meetings).toHaveLength(50);
    // FotMob's own summary for these meetings is 30–12–8.
    expect(meetings.filter((m) => m.goalsFor > m.goalsAgainst)).toHaveLength(30);
    expect(meetings.filter((m) => m.goalsFor === m.goalsAgainst)).toHaveLength(12);
  });

  it("reads a head-to-head score from the team's side either way round", () => {
    const meeting = (homeId: string, scoreStr: string) => ({
      league: { name: "LaLiga" },
      home: { id: homeId },
      away: { id: homeId === "8634" ? "1" : "8634" },
      status: { utcTime: "2025-01-01T20:00:00Z", finished: true, scoreStr },
    });
    const { meetings } = mapHeadToHead({ matches: [meeting("8634", "3 - 1"), meeting("1", "3 - 1")] }, 8634);
    expect(meetings.map((m) => [m.isHome, m.goalsFor, m.goalsAgainst])).toEqual([
      [true, 3, 1],
      [false, 1, 3],
    ]);
  });
});

/* ---------- The import ---------- */

const listedMatch = (id: string, kickoff: string, finished: boolean, changes: Partial<ListedMatch> = {}): ListedMatch => ({
  externalId: id,
  kickoffAt: new Date(kickoff),
  isHome: true,
  finished,
  opponent: { externalId: `opp${id}`, name: `Opp ${id}` },
  goalsFor: finished ? 1 : null,
  goalsAgainst: finished ? 0 : null,
  competition: "LaLiga",
  ...changes,
});

describe("planFetches", () => {
  const now = new Date("2026-11-30T12:00:00Z");
  const entry = (id: string, kickoff: string, finished: boolean) => ({ match: listedMatch(id, kickoff, finished), fixtureId: `f${id}` });
  const played = entry("1", "2026-11-29T15:00:00Z", true);
  const older = entry("2", "2026-11-20T15:00:00Z", true);
  const next = entry("3", "2026-12-02T20:00:00Z", false);
  const status = (changes: object) => ({ hasReport: true, hasHeadToHead: true, hasOpponent: true, updatedAt: now, ...changes });

  it("fetches the next match's head-to-head first, then missing reports newest first", () => {
    const plan = planFetches([older, played, next], new Map(), now);
    expect(plan.map((item) => [item.externalId, item.reason, item.opponentExternalId])).toEqual([
      ["3", "head-to-head", "opp3"],
      ["1", "report", "opp1"],
      ["2", "report", "opp2"],
    ]);
  });

  it("refetches a report once, when it was taken before the numbers were final", () => {
    expect(planFetches([played], new Map([["f1", status({ updatedAt: new Date("2026-11-29T17:30:00Z") })]]), now)).toHaveLength(1);
    expect(planFetches([played], new Map([["f1", status({ updatedAt: new Date("2026-11-29T22:00:00Z") })]]), now)).toHaveLength(0);
  });

  it("refetches a report stored in an older shape", () => {
    expect(planFetches([played], new Map([["f1", status({ hasReport: false })]]), now)).toHaveLength(1);
  });

  it("keeps a fresh head-to-head, but refetches it when the opponent's id is missing", () => {
    expect(planFetches([next], new Map([["f3", status({ hasReport: false })]]), now)).toHaveLength(0);
    expect(planFetches([next], new Map([["f3", status({ hasReport: false, hasOpponent: false })]]), now)).toHaveLength(1);
  });

  it("scouts the opponent's latest played matches that are not stored yet", () => {
    const theirs = [
      listedMatch("a", "2026-11-01T20:00:00Z", true),
      listedMatch("b", "2026-11-08T20:00:00Z", true),
      listedMatch("c", "2026-12-09T20:00:00Z", false),
    ];
    expect(planScouting(theirs, new Set(["b"]), new Date("2026-11-30T12:00:00Z")).map((m) => m.externalId)).toEqual(["a"]);
  });
});

describe("runMatchStats", () => {
  let pg: PGlite;
  let database: Database;
  const scope = { provider: "football-data", teamExternalId: "81", season: 2026 };
  const now = new Date("2026-11-20T12:00:00Z");
  const real = createFotmobStatsProvider(async (path) =>
    path === "/api/data/passNetwork" ? recorded("pass-network") : recorded("match-stats-finished"),
  );

  /** Atlético away (played 8 Nov) and Villarreal at home (22 Nov, next on 20 Nov), plus Villarreal's own season. */
  function provider(getMatchFacts?: MatchStatsProvider["getMatchFacts"]): MatchStatsProvider {
    return {
      name: "fotmob",
      barcaExternalId: "8634",
      listTeamMatches: async (teamId) =>
        teamId === "8634"
          ? [
              listedMatch("a", "2026-11-08T20:00:00Z", true, { isHome: false }),
              listedMatch("v", "2026-11-22T13:00:00Z", false, { opponent: { externalId: "vil", name: "Villarreal" } }),
              // A friendly: no fixture of ours, so it is skipped.
              listedMatch("x", "2026-08-01T18:00:00Z", true),
            ]
          : [listedMatch("s1", "2026-11-15T18:00:00Z", true, { opponent: { externalId: "z", name: "Getafe" } })],
      getMatchFacts:
        getMatchFacts ??
        (async (match, warnings) => {
          if (match.matchExternalId === "v") {
            return {
              report: null,
              headToHead: { meetings: [{ kickoffAt: new Date("2025-05-01"), competition: "LaLiga", isHome: true, goalsFor: 4, goalsAgainst: 0 }] },
            };
          }
          const facts = await real.getMatchFacts({ ...match, matchExternalId: "5868143", teamExternalId: "8634" }, warnings);
          return { ...facts, headToHead: null };
        }),
    };
  }

  beforeEach(async () => {
    ({ pg, database } = await createIngestedDatabase());
  });

  afterEach(async () => {
    await pg.close();
  });

  it("stores reports, the next match's head-to-head and opponent, and scouts that opponent", async () => {
    const result = await runMatchStats({ database, provider: provider(), scope, now, sleep: async () => {} });
    expect(result.status).toBe("success");
    expect(result.saved.map((item) => item.reason).sort()).toEqual(["head-to-head", "report"]);
    expect(result.scouted).toEqual(["s1"]);

    const matches = await getSeasonMatches(database, scope);
    const atletico = matches.find((m) => m.kickoffAt.toISOString() === "2026-11-08T20:00:00.000Z");
    const villarreal = matches.find((m) => m.kickoffAt.toISOString() === "2026-11-22T13:00:00.000Z");
    const reports = await getSeasonReports(database, 2026);
    expect(reports.get(atletico?.id ?? "")?.team.possession).toBe(74);
    expect(reports.has(villarreal?.id ?? "")).toBe(false);

    const next = await getNextMatchFacts(database, villarreal?.id ?? "");
    expect(next.opponentExternalId).toBe("vil");
    expect(next.headToHead?.meetings[0]?.goalsFor).toBe(4);
    const scouted = await getScoutedMatches(database, "vil", 5);
    expect(scouted.map((m) => [m.externalId, m.opponentName])).toEqual([["s1", "Getafe"]]);
  });

  it("never wipes a stored report with a refresh that could not read one", async () => {
    await runMatchStats({ database, provider: provider(), scope, now, sleep: async () => {} });
    await pg.query("update match_stats set updated_at = '2026-11-08T21:00:00Z'");
    await runMatchStats({ database, provider: provider(async () => ({ report: null, headToHead: null })), scope, now, sleep: async () => {} });
    expect([...(await getSeasonReports(database, 2026)).values()][0]?.team.possession).toBe(74);
  });

  it("reports a failure when FotMob is down, and writes nothing", async () => {
    const down: MatchStatsProvider = {
      name: "fotmob",
      barcaExternalId: "8634",
      listTeamMatches: async () => {
        throw new Error("FotMob is down");
      },
      getMatchFacts: async () => ({ report: null, headToHead: null }),
    };
    const result = await runMatchStats({ database, provider: down, scope, now });
    expect(result).toMatchObject({ status: "failed", error: "FotMob is down" });
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from match_stats");
    expect(rows[0]?.n).toBe(0);
  });
});

/* ---------- Form ---------- */

describe("buildMomentum", () => {
  it("waits for enough matches before calling it", () => {
    expect(buildMomentum([W(), W(), L()], new Map()).verdict).toBe("early");
  });

  it("calls a team rising when the last five earn clearly more points", () => {
    const momentum = buildMomentum([L(), D(), L(), D(), W(), W(), W(), W(), W()], new Map());
    expect(momentum).toMatchObject({ verdict: "rising", reason: "points", run: { kind: "W", length: 5 } });
  });

  it("calls a team dipping when points fall away", () => {
    expect(buildMomentum([W(), W(), W(), W(), D(), L(), D(), L(), D()], new Map()).verdict).toBe("dipping");
  });

  it("lets xG decide when points are steady", () => {
    // 10 points from each five: points per match did not move.
    const matches = [W(), W(), W(), D(), L(), W(), W(), W(), D(), L()];
    const reports = new Map(matches.map((m, index) => [m.id, report({ team: side({ xg: index < 5 ? 1 : 2.5 }), opponent: side({ xg: 1 }) })]));
    expect(buildMomentum(matches, reports)).toMatchObject({ verdict: "rising", reason: "xg" });
    expect(buildMomentum(matches, new Map()).verdict).toBe("steady");
  });
});

describe("getTableContext", () => {
  const row = (name: string, rank: number, points: number, isBarca = false): LeagueRow => ({
    teamId: name, name, logoUrl: null, isBarca, rank, points, played: 14,
    won: null, drawn: null, lost: null, goalsFor: null, goalsAgainst: null, form: null,
  });

  it("gives the lead over second when top, or the gap to the leader", () => {
    expect(getTableContext([row("Barça", 1, 39, true), row("Atleti", 2, 34)])).toMatchObject({ gap: 5, rival: "Atleti" });
    expect(getTableContext([row("Madrid", 1, 40), row("Barça", 2, 37, true)])).toMatchObject({ rank: 2, gap: 3, rival: "Madrid" });
    expect(getTableContext([row("Madrid", 1, 40)])).toBeNull();
  });
});

describe("buildGameState and talking points", () => {
  it("records how matches ended by the half-time score", () => {
    const state = buildGameState([
      match(2, 0, { halfTimeFor: 1, halfTimeAgainst: 0 }),
      match(1, 1, { halfTimeFor: 1, halfTimeAgainst: 0 }),
      match(2, 1, { halfTimeFor: 0, halfTimeAgainst: 1 }),
      match(3, 0),
    ]);
    expect(state).toMatchObject({ known: 3, pointsFromBehind: 3, pointsDroppedFromAhead: 2 });
  });

  it("notices a team that has scored in every match", () => {
    expect(buildTalkingPoints([W(), W(), D()], new Map())).toContainEqual({ kind: "scoredEvery", count: 3 });
    expect(buildTalkingPoints([], new Map())).toEqual([]);
  });

  it("sums up the head-to-head from Barça's side", () => {
    const meeting = (year: number, goalsFor: number, goalsAgainst: number) => ({
      kickoffAt: new Date(Date.UTC(year, 0, 1)), competition: "LaLiga", isHome: true, goalsFor, goalsAgainst,
    });
    expect(summariseHeadToHead({ meetings: [meeting(2026, 2, 1), meeting(2020, 1, 1), meeting(2015, 0, 2)] })).toMatchObject({
      total: 3, wins: 1, draws: 1, losses: 1, goalsFor: 3, goalsAgainst: 4, since: 2015,
    });
    expect(summariseHeadToHead(null)).toBeNull();
  });
});

/* ---------- Tactics ---------- */

describe("positions and roles", () => {
  it("names a line-up slot", () => {
    expect(positionOf({ along: 0.1, across: 0.5 })).toBe("GK");
    expect(positionOf({ along: 0.29, across: 0.12 })).toBe("LB");
    expect(positionOf({ along: 0.29, across: 0.62 })).toBe("CB");
    expect(positionOf({ along: 0.48, across: 0.3 })).toBe("DM");
    expect(positionOf({ along: 0.68, across: 0.84 })).toBe("RW");
    expect(positionOf({ along: 0.68, across: 0.5 })).toBe("AM");
    expect(positionOf({ along: 0.87, across: 0.5 })).toBe("ST");
  });

  it("reads a role from where a player really is", () => {
    // Cancelo: left-back slot, plays in midfield and inside.
    expect(roleShift("LB", { along: 0.29, across: 0.13 }, { along: 0.52, across: 0.25 })).toBe("inverts");
    expect(roleShift("RB", { along: 0.29, across: 0.87 }, { along: 0.45, across: 0.88 })).toBe("pushes-high");
    expect(roleShift("ST", { along: 0.87, across: 0.5 }, { along: 0.64, across: 0.56 })).toBe("drops-deep");
    expect(roleShift("LW", { along: 0.7, across: 0.12 }, { along: 0.7, across: 0.3 })).toBe("drifts-inside");
    expect(roleShift("RW", { along: 0.7, across: 0.84 }, { along: 0.65, across: 0.8 })).toBeNull();
    expect(roleShift("GK", { along: 0.1, across: 0.5 }, { along: 0.3, across: 0.5 })).toBeNull();
  });

  it("shortens names, and keeps two of a surname apart", () => {
    const names = shortNames(["Joan García", "Eric García", "Pedri", "Lamine Yamal"]);
    expect([...names.values()]).toEqual(["J. García", "E. García", "Pedri", "Yamal"]);
  });
});

describe("buildStyle", () => {
  it("measures possession play, pressing and territory over the matches that have them", () => {
    const a = report({
      team: side({ possession: 70, passes: 600, accuratePasses: 540, ownHalfPasses: 300, oppositionHalfPasses: 300, longBalls: 30, tackles: 10, interceptions: 5, fouls: 5, xg: 2 }),
      opponent: side({ passes: 200, accuratePasses: 150, oppositionHalfPasses: 100, offsides: 4, xg: 0.5 }),
      lanes: { left: 10, centre: 20, right: 30 },
    });
    const b = report({
      team: side({ possession: 60, passes: 400, accuratePasses: 340, ownHalfPasses: 200, oppositionHalfPasses: 100, longBalls: 20, tackles: 15, interceptions: 5, fouls: 0, xg: 1 }),
      opponent: side({ passes: 200, accuratePasses: 170, oppositionHalfPasses: 100, offsides: 2, xg: 1.5 }),
    });
    const style = buildStyle([reported(a, 2, 0), reported(b, 0, 1)]);
    expect(style.possession).toBe(65);
    expect(style.passAccuracy).toBe(88);
    expect(style.ownHalfShare).toBe(56); // 500 of 900
    expect(style.longBallShare).toBe(5);
    expect(style.fieldTilt).toBe(67); // 400 of 600
    expect(style.ppda).toBe(10); // 400 opponent passes, 40 actions
    expect(style.opponentPassAccuracy).toBe(80);
    expect(style.offsidesWon).toBe(3);
    expect(style.lanes).toEqual({ left: 17, centre: 33, right: 50 });
    expect(style.finishing).toEqual({ goals: 2, xg: 3 });
    expect(style.keeping).toEqual({ conceded: 1, xg: 2 });
  });

  it("splits chances by how they came, and keeps every shot for the maps", () => {
    const mix = chanceMix([
      shot({ xg: 0.6, situation: "open-play", at: { along: 0.95, across: 0.5 } }),
      shot({ xg: 0.2, situation: "corner", body: "head", at: { along: 0.95, across: 0.5 } }),
      shot({ xg: 0.2, situation: "fast-break", at: { along: 0.7, across: 0.5 } }),
    ]);
    expect(mix.bySituation).toEqual({ "open-play": 60, "fast-break": 20, "set-piece": 20, penalty: 0 });
    expect(mix.insideBox).toBe(67);
    expect(mix.headers).toBe(33);
    const style = buildStyle([reported(report({ shots: [shot(), shot({ forTeam: false })] }))]);
    expect(style.shotsFor).toHaveLength(1);
    expect(style.shotsAgainstList).toHaveLength(1);
  });
});

describe("buildShape", () => {
  const slots: [string, number, number][] = [
    ["Keeper", 0.1, 0.5], ["Left", 0.29, 0.13], ["CB1", 0.29, 0.38], ["CB2", 0.29, 0.62], ["Right", 0.29, 0.87],
    ["Six", 0.48, 0.3], ["Eight", 0.48, 0.7], ["LW", 0.68, 0.16], ["Ten", 0.68, 0.5], ["RW", 0.68, 0.84], ["Nine", 0.87, 0.5],
  ];
  const eleven = (extra: PlayerMatch[] = []) =>
    report({
      formation: "4-2-3-1",
      players: [
        ...slots.map(([name, along, across]) =>
          player(name, { slot: { along, across }, average: name === "Left" ? { along: 0.52, across: 0.25 } : { along: along + 0.05, across } }),
        ),
        ...extra,
      ],
      passPairs: [
        { from: "Six", to: "Eight", count: 20 },
        { from: "Eight", to: "Six", count: 10 },
        { from: "CB1", to: "CB2", count: 12 },
      ],
    });

  it("draws the typical eleven, its passing links and how high it defends", () => {
    // A substitute winger with many minutes but no starts must not push a starter out.
    const sub = player("Super sub", { started: false, minutes: 300, average: { along: 0.7, across: 0.2 } });
    const shape = buildShape([reported(eleven([sub])), reported(eleven())]);
    expect(shape.players).toHaveLength(11);
    expect(shape.players.map((p) => p.name)).not.toContain("Super sub");
    expect(shape.players.find((p) => p.name === "Left")?.shift).toBe("inverts");
    expect(shape.links[0]).toEqual({ a: "Eight", b: "Six", perMatch: 30 });
    expect(shape.lineHeight).toBe(Math.round(0.34 * 105));
    expect(shape.formations).toEqual([{ formation: "4-2-3-1", count: 2 }]);
  });

  it("has no shape without a pass network", () => {
    expect(buildShape([reported(report({ players: [player("A", { slot: { along: 0.5, across: 0.5 } })] }))]).matches).toBe(0);
  });
});

describe("buildPlayers", () => {
  it("works per 90, tags the squad's best and reads shooting habits", () => {
    const shots = [
      ...Array.from({ length: 4 }, () => shot({ player: "Winger", body: "left", at: { along: 0.9, across: 0.6 } })),
      shot({ player: "Winger", body: "head", at: { along: 0.7, across: 0.5 } }),
    ];
    const matches = [1, 2, 3, 4].map(() =>
      reported(
        report({
          players: [
            player("Winger", { xg: 0.5, xa: 0.4, chancesCreated: 3, dribbles: 3, dribbleAttempts: 4, slot: { along: 0.7, across: 0.84 }, average: { along: 0.65, across: 0.8 } }),
            player("Holder", { finalThirdPasses: 12, tackles: 3, interceptions: 2, slot: { along: 0.48, across: 0.5 } }),
            player("Bench", { started: false, minutes: 20 }),
          ],
          shots,
          passPairs: [{ from: "Holder", to: "Winger", count: 6 }],
        }),
      ),
    );
    const players = buildPlayers(matches);
    expect(players.map((p) => p.name)).toEqual(["Winger", "Holder"]); // Bench: under 270 minutes
    const winger = players[0];
    expect(winger).toMatchObject({ position: "RW", side: "right", starts: 4, dribbleSuccess: 75 });
    expect(winger?.per90.xg).toBe(0.5);
    expect(winger?.traits).toContain("creator");
    expect(winger?.shooting).toEqual({ left: 80, right: 0, head: 20, insideBox: 80 });
    const holder = players[1];
    expect(holder?.traits).toContain("progressor");
    expect(holder?.favouriteTarget).toEqual({ name: "Winger", perMatch: 6 });
  });
});

describe("buildCoach", () => {
  it("reads rotation and substitution habits", () => {
    const xi = (names: string[]) => names.map((name) => player(name));
    const base = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"];
    const first = reported(
      report({
        coach: "Flick",
        players: [...xi(base), player("S1", { started: false, minutes: 30, goals: 1 })],
        substitutions: [
          { minute: 46, on: "S1", off: "A", reason: "tactical" },
          { minute: 70, on: "S2", off: "B", reason: "tactical" },
          { minute: 70, on: "S3", off: "C", reason: "injury" },
        ],
        goals: [{ minute: 20, addedMinute: null, forTeam: true }],
      }),
    );
    const second = reported(
      report({
        coach: "Flick",
        players: xi(["A", "B", "C", "D", "E", "F", "G", "H", "X", "Y", "Z"]),
        substitutions: [{ minute: 60, on: "S1", off: "X", reason: "tactical" }],
        goals: [{ minute: 55, addedMinute: null, forTeam: false }],
      }),
    );
    const coach = buildCoach([first, second]);
    expect(coach).toMatchObject({
      coach: "Flick",
      distinctElevens: 2,
      changesPerMatch: 3,
      subsPerMatch: 2,
      firstSubMinute: 53,
      halfTimeChanges: 50,
      multipleChanges: 50,
      injuryChanges: 1,
      benchGoals: 1,
    });
    expect(coach.firstSubByState).toEqual({ leading: 46, level: null, trailing: 60 });
    expect(coach.timeline[0]?.changes).toEqual([
      { minute: 46, count: 1, state: "leading" },
      { minute: 70, count: 2, state: "leading" },
    ]);
  });
});

describe("isLatestPlayed", () => {
  it("is true only for Barça's most recent played match", () => {
    const older = W();
    const latest = D();
    const upcoming = match(0, 0, { status: "scheduled", goalsFor: null, goalsAgainst: null });
    const matches = [older, latest, upcoming];
    expect(isLatestPlayed(matches, latest.id)).toBe(true);
    // An older match with numbers is not "the last match" once a newer result is in.
    expect(isLatestPlayed(matches, older.id)).toBe(false);
    expect(isLatestPlayed(matches, upcoming.id)).toBe(false);
  });

  it("is false when nothing has been played", () => {
    expect(isLatestPlayed([], "m1")).toBe(false);
  });
});
