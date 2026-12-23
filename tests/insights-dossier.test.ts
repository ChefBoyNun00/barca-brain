import { describe, expect, it } from "vitest";
import type { CompetitionResult, CompetitionScorer, CompetitionStanding } from "@/domain/brain";
import type { BrainData } from "@/features/insights/brain/build";
import { buildDossier, standingOf } from "@/features/insights/brain/dossier";
import { leagueField } from "@/features/insights/brain/league-field";

const team = (id: string) => ({ id, name: id.toUpperCase(), logoUrl: null });
const TEAMS = ["barca", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l"];

function result(
  competitionId: string,
  home: string,
  away: string,
  score: [number, number],
  halfTime: [number, number],
  day: number,
): CompetitionResult {
  return {
    id: `${competitionId}-${home}-${away}-${day}`,
    competitionId,
    competition: competitionId,
    isLeague: competitionId === "league",
    kickoffAt: new Date(Date.UTC(2026, 8, day)),
    home: team(home),
    away: team(away),
    homeGoals: score[0],
    awayGoals: score[1],
    homeGoalsHalfTime: halfTime[0],
    awayGoalsHalfTime: halfTime[1],
  };
}

const scorer = (competitionId: string, name: string, goals: number, assists: number | null): CompetitionScorer => ({
  competitionId,
  teamId: "barca",
  name,
  goals,
  assists,
  penalties: null,
  matchesPlayed: null,
});

const standing = (teamId: string, rank: number): CompetitionStanding => ({ competitionId: "league", teamId, rank, points: 30 - rank, played: 3 });

/** Barça: two league wins, one league defeat from behind, one European win. Twelve-team league. */
function data(): BrainData {
  const others: CompetitionResult[] = [];
  for (let i = 1; i < TEAMS.length - 1; i += 2) {
    for (let day = 1; day <= 3; day++) others.push(result("league", TEAMS[i]!, TEAMS[i + 1]!, [1, 0], [0, 0], day));
  }
  return {
    barcaId: "barca",
    matches: [],
    results: [
      result("league", "barca", "b", [4, 0], [2, 0], 1),
      result("league", "c", "barca", [0, 2], [0, 0], 2),
      result("league", "barca", "d", [1, 2], [0, 1], 3),
      result("cup", "barca", "z", [3, 1], [1, 0], 4),
      ...others,
    ],
    standings: TEAMS.map((id, i) => standing(id, i + 1)),
    scorers: [scorer("league", "Nine", 5, 1), scorer("cup", "Nine", 2, null), scorer("league", "Ten", 1, 3)],
  };
}

describe("the dossier", () => {
  const dossier = buildDossier(data())!;

  it("counts every competition for Barça's own story", () => {
    expect(dossier.total).toMatchObject({ played: 4, won: 3, drawn: 0, lost: 1, goalsFor: 10, goalsAgainst: 3 });
    expect(dossier.margins).toEqual({ winBig: 1, winTwo: 2, winOne: 0, draw: 0, lossOne: 1, lossBig: 0 });
    expect(dossier.atBreak.trailing).toMatchObject({ played: 1, lost: 1 });
    expect(dossier.atBreak.leading).toMatchObject({ played: 2, won: 2 });
    expect(dossier.concededIn).toBe(2);
    expect(dossier.defeats.map((d) => d.opponent.id)).toEqual(["d"]);
  });

  it("adds a scorer's goals across competitions and calls out dependence on one", () => {
    expect(dossier.players[0]).toMatchObject({ name: "Nine", goals: 7, league: 5, europe: 2, assists: 1 });
    expect(dossier.players[0]?.share).toBeCloseTo(0.7);
    expect(dossier.dependence?.name).toBe("Nine");
    expect(dossier.scorerCount).toBe(2);
  });

  it("keeps league comparisons to the league", () => {
    expect(dossier.league.record).toMatchObject({ played: 3, won: 2, lost: 1 });
    expect(dossier.field).toHaveLength(TEAMS.length - 1); // the twelfth never plays
    expect(dossier.race.some((line) => line.isBarca)).toBe(true);
    expect(dossier.race.find((line) => line.isBarca)?.points).toEqual([3, 6, 6]);
  });

  it("only calls something a gap when others clearly do it better, and names the best", () => {
    for (const gap of dossier.gaps) {
      expect(gap.rank.rank).toBeGreaterThan(4);
      expect(gap.leader.value).not.toBe(gap.rank.value);
    }
  });

  it("is null before Barça have a league result", () => {
    expect(buildDossier({ ...data(), results: [] })).toBeNull();
  });

  it("puts first at 1 and last at 0", () => {
    expect(standingOf({ rank: 1, of: 20 })).toBe(1);
    expect(standingOf({ rank: 20, of: 20 })).toBe(0);
  });
});

describe("Barça against the whole league", () => {
  const lines = leagueField(data(), "league");
  const line = (metric: string) => lines.find((l) => l.metric === metric)!;

  it("places every team between the worst value (0) and the best (1)", () => {
    const goals = line("goalsFor");
    // Eleven of the twelve have played; a team without a match has no value to place.
    expect(goals.teams).toHaveLength(11);
    expect(Math.min(...goals.teams.map((t) => t.at))).toBe(0);
    expect(Math.max(...goals.teams.map((t) => t.at))).toBe(1);
  });

  it("names nobody above Barça when Barça lead, and the leader when they do not", () => {
    expect(line("goalsFor")).toMatchObject({ barca: { rank: 1 }, leader: null });
    const conceded = line("goalsAgainst");
    expect(conceded.barca.rank).toBeGreaterThan(1);
    expect(conceded.leader?.value).toBe(0);
    // Fewest let in is best, so the leader stands at 1.
    expect(conceded.teams.find((t) => t.id === conceded.leader?.team.id)?.at).toBe(1);
  });

  it("leaves out a measure Barça have too few matches for", () => {
    expect(lines.map((l) => l.metric)).not.toContain("awayForm");
  });
});
