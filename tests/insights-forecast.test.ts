import { describe, expect, it } from "vitest";
import type { CompetitionResult } from "@/domain/brain";
import { forecastMatch, percentOf, poisson, seasonOutlook, strengthsFrom, percentShares } from "@/features/insights/brain/forecast";
import { currentStreak, longestStreak, seasonNumbers } from "@/features/insights/brain/numbers";
import { teamMatches } from "@/features/insights/brain/profile";

const team = (id: string) => ({ id, name: id, logoUrl: null });
const IDS = ["a", "b", "c", "d"];

/** Ten rounds of six: "a" always wins 3–0, everyone else draws 1–1. */
const results: CompetitionResult[] = Array.from({ length: 10 }, (_, round) =>
  IDS.flatMap((home) => IDS.filter((away) => away > home).map((away) => [home, away] as const)).map(([home, away], i) => {
    const flip = round % 2 === 1;
    const h = flip ? away : home;
    const w = flip ? home : away;
    return {
      id: `${round}-${i}`,
      competitionId: "league",
      competition: "La Liga",
      isLeague: true,
      kickoffAt: new Date(Date.UTC(2026, 7, 1 + round, i)),
      home: team(h),
      away: team(w),
      homeGoals: h === "a" ? 3 : w === "a" ? 0 : 1,
      awayGoals: w === "a" ? 3 : h === "a" ? 0 : 1,
      homeGoalsHalfTime: 0,
      awayGoalsHalfTime: 0,
    };
  }),
).flat();

describe("match forecast", () => {
  const strengths = strengthsFrom(results, "league")!;

  it("spreads all the chance over goals", () => {
    expect(poisson(2.4).reduce((sum, p) => sum + p, 0)).toBeCloseTo(1, 10);
  });

  it("favours the stronger side, and the three outcomes add up", () => {
    const forecast = forecastMatch(strengths, "a", "b", false)!;
    expect(forecast.win).toBeGreaterThan(forecast.loss);
    expect(forecast.win + forecast.draw + forecast.loss).toBeCloseTo(1, 10);
    expect(forecast.expectedFor).toBeGreaterThan(forecast.expectedAgainst);
    expect(forecast.scores).toHaveLength(3);
    expect(forecast.scores[0]!.chance).toBeGreaterThanOrEqual(forecast.scores[1]!.chance);
  });

  it("says nothing on too few matches or an unknown team", () => {
    expect(strengthsFrom(results.slice(0, 10), "league")).toBeNull();
    expect(forecastMatch(strengths, "a", "nobody", true)).toBeNull();
  });

  it("never claims certainty", () => {
    expect([percentOf(0), percentOf(0.001), percentOf(0.5), percentOf(0.999), percentOf(1)]).toEqual(["0%", "<1%", "50%", ">99%", "100%"]);
  });
});

describe("title race", () => {
  const remaining = [
    { competitionId: "league", kickoffAt: new Date(Date.UTC(2027, 0, 1)), homeId: "a", awayId: "b" },
    { competitionId: "league", kickoffAt: new Date(Date.UTC(2027, 0, 2)), homeId: "c", awayId: "a" },
  ];

  it("gives the runaway leader the title, the same way every time", () => {
    const outlook = seasonOutlook(results, remaining, "league", "a", 200)!;
    expect(outlook.team.champion).toBe(1);
    expect(outlook.team.topPlaces).toBe(1);
    expect(outlook.team.left).toBe(2);
    expect(outlook.team.projected).toBeGreaterThanOrEqual(outlook.team.points);
    expect(outlook.team.low).toBeLessThanOrEqual(outlook.team.high);
    expect(outlook.table.reduce((sum, line) => sum + line.champion, 0)).toBeCloseTo(1, 10);
    expect(seasonOutlook(results, remaining, "league", "a", 200)).toEqual(outlook);
  });

  it("is silent when nothing is left to play", () => {
    expect(seasonOutlook(results, [], "league", "a", 10)).toBeNull();
  });
});

describe("season numbers", () => {
  it("counts runs from the latest match back", () => {
    const matches = teamMatches(results, "a", "league");
    expect(currentStreak(matches, (m) => m.outcome === "W")).toBe(matches.length);
    expect(currentStreak(matches, (m) => m.outcome === "L")).toBe(0);
    expect(longestStreak(matches, (m) => m.outcome === "W")).toBe(matches.length);
  });

  it("adds up the season", () => {
    const numbers = seasonNumbers(results, "a")!;
    expect(numbers.total.won).toBe(numbers.total.played);
    expect(numbers.cleanSheets).toBe(numbers.total.played);
    expect(numbers.lateShare).toBe(1);
    expect(numbers.biggestWin?.goalsFor).toBe(3);
    expect(seasonNumbers(results, "nobody")).toBeNull();
  });
});

describe("outcome percentages", () => {
  it("adds up to 100 when plain rounding would give 101", () => {
    expect(percentShares([0.717, 0.168, 0.115])).toEqual(["72%", "17%", "11%"]);
  });
  it("does not print 0% for a chance that exists", () => {
    expect(percentShares([0.992, 0.005, 0.003])[1]).toBe("<1%");
  });
});
