import { describe, expect, it } from "vitest";
import type { PlayerCompetitionStats, SeasonMatch, SquadPlayer } from "@/domain/home";
import type { MatchReport, PlayerMatch } from "@/domain/match-stats";
import { squadFinder, withFotmobAssists } from "@/features/squad/fotmob-assists";

const LEAGUE = "Primera Division";
const EUROPE = "UEFA Champions League";

function player(id: string, name: string, stats: PlayerCompetitionStats[] = []): SquadPlayer {
  return { id, name, position: null, birthDate: null, nationality: null, photo: null, stats };
}

const row = (competition: string, goals: number, assists: number | null, matches = 10): PlayerCompetitionStats => ({
  competition,
  isLeague: competition === LEAGUE,
  matches,
  goals,
  assists,
});

function match(id: string, competition: string, status: SeasonMatch["status"] = "finished"): SeasonMatch {
  return {
    id,
    kickoffAt: new Date("2026-10-01T19:00:00Z"),
    status,
    competition,
    isLeague: competition === LEAGUE,
    round: null,
    opponent: null,
    isHome: true,
    goalsFor: status === "finished" ? 1 : null,
    goalsAgainst: status === "finished" ? 0 : null,
    halfTimeFor: null,
    halfTimeAgainst: null,
  };
}

type Line = { id: string; name: string; goals?: number; assists?: number; minutes?: number };

/** Only the players matter here; the rest of the report is never read. */
function report(lines: Line[]): MatchReport {
  const players = lines.map(
    ({ id, name, goals = 0, assists = 0, minutes = 90 }) => ({ id, name, goals, assists, minutes }) as PlayerMatch,
  );
  return { players } as unknown as MatchReport;
}

describe("squadFinder", () => {
  const squad = [
    player("1", "Alejandro Balde"),
    player("2", "Pablo Gavira"),
    player("3", "Eric García"),
    player("4", "Joan García"),
    player("5", "Pedri"),
  ];
  const find = squadFinder(squad);

  it("matches the same name with or without accents", () => {
    expect(find("pedri")?.id).toBe("5");
    expect(find("Eric Garcia")?.id).toBe("3");
  });

  it("knows nicknames and a surname only one player has", () => {
    expect(find("Gavi")?.id).toBe("2");
    expect(find("Álex Balde")?.id).toBe("1");
  });

  it("does not guess between two players with one surname", () => {
    expect(find("E. García")).toBeNull();
    expect(find("Somebody Else")).toBeNull();
  });
});

describe("withFotmobAssists", () => {
  const matches = [match("m1", LEAGUE), match("m2", LEAGUE), match("m3", EUROPE), match("m4", LEAGUE, "scheduled")];

  it("counts every assist by competition, replacing the old source's numbers", () => {
    const squad = [player("p", "Pedri", [row(LEAGUE, 1, 0, 14)])];
    const reports = new Map([
      ["m1", report([{ id: "f1", name: "Pedri", assists: 2 }])],
      ["m2", report([{ id: "f1", name: "Pedri", assists: 1 }])],
      ["m3", report([{ id: "f1", name: "Pedri", assists: 1 }])],
    ]);
    const { squad: result, source } = withFotmobAssists(squad, matches, reports);
    expect(source).toBe("fotmob");
    // The league row keeps football-data's goals and matches; Europe is new because he only assisted there.
    expect(result[0]?.stats).toEqual([
      { competition: LEAGUE, isLeague: true, matches: 14, goals: 1, assists: 3 },
      { competition: EUROPE, isLeague: false, matches: 1, goals: 0, assists: 1 },
    ]);
  });

  it("gives a player who never scored a row for each competition he played in", () => {
    const squad = [player("c", "Pau Cubarsí")];
    const reports = new Map([
      ["m1", report([{ id: "f2", name: "Pau Cubarsi", assists: 1 }])],
      ["m2", report([{ id: "f2", name: "Pau Cubarsi", minutes: 0 }])],
      ["m3", report([{ id: "f2", name: "Pau Cubarsi" }])],
    ]);
    const { squad: result } = withFotmobAssists(squad, matches, reports);
    // An unused substitute (0 minutes) is not an appearance.
    expect(result[0]?.stats).toEqual([
      { competition: LEAGUE, isLeague: true, matches: 1, goals: 0, assists: 1 },
      { competition: EUROPE, isLeague: false, matches: 1, goals: 0, assists: 0 },
    ]);
  });

  it("adds nothing for a player who sat on the bench all season", () => {
    const squad = [player("k", "Wojciech Szczęsny")];
    const reports = new Map([
      ["m1", report([{ id: "f6", name: "Wojciech Szczesny", minutes: 0 }])],
      ["m2", report([])],
      ["m3", report([])],
    ]);
    const { squad: result } = withFotmobAssists(squad, matches, reports);
    expect(result[0]?.stats).toEqual([]);
  });

  it("turns an unknown assist count into a real zero once every match is covered", () => {
    const squad = [player("r", "Raphinha", [row(LEAGUE, 5, null)])];
    const reports = new Map([
      ["m1", report([{ id: "f3", name: "Raphinha", goals: 3 }])],
      ["m2", report([{ id: "f3", name: "Raphinha", goals: 2 }])],
      ["m3", report([])],
    ]);
    const { squad: result } = withFotmobAssists(squad, matches, reports);
    expect(result[0]?.stats[0]?.assists).toBe(0);
  });

  it("keeps the old numbers when a finished match has no report", () => {
    const squad = [player("p", "Pedri", [row(LEAGUE, 1, 4)])];
    const reports = new Map([["m1", report([{ id: "f1", name: "Pedri", assists: 9 }])]]);
    const result = withFotmobAssists(squad, matches, reports);
    expect(result.source).toBe("football-data");
    expect(result.squad).toBe(squad);
  });

  it("leaves a player alone when two FotMob players land on him", () => {
    const squad = [player("y", "Lamine Yamal", [row(LEAGUE, 3, 2)])];
    const reports = new Map([
      ["m1", report([{ id: "f4", name: "Lamine Yamal", assists: 1 }])],
      ["m2", report([{ id: "f5", name: "Yamal", assists: 5 }])],
      ["m3", report([])],
    ]);
    const { squad: result } = withFotmobAssists(squad, matches, reports);
    expect(result[0]?.stats).toEqual([row(LEAGUE, 3, 2)]);
  });
});
