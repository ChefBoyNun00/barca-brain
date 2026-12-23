import { describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import { currentWinRun, goalSteps, nearestStep } from "@/features/home/season-goals";

const season = (...scores: ([number, number] | null)[]): SeasonMatch[] =>
  scores.map((score, index) => ({
    id: `m${index}`,
    kickoffAt: new Date(2026, 8, index + 1),
    status: score ? "finished" : "scheduled",
    competition: "Primera Division",
    isLeague: true,
    round: null,
    opponent: { id: "o", name: "Rival", logoUrl: null },
    isHome: true,
    goalsFor: score?.[0] ?? null,
    goalsAgainst: score?.[1] ?? null,
    halfTimeFor: null,
    halfTimeAgainst: null,
  }));

describe("the season's goals", () => {
  it("adds up match by match, and skips a match without a score", () => {
    const steps = goalSteps(season([3, 0], null, [0, 1], [2, 2], null));
    expect(steps.map(({ position, goals, total }) => [position, goals, total])).toEqual([
      [0, 3, 3],
      [2, 0, 3],
      [3, 2, 5],
    ]);
  });

  it("counts wins in a row back from the latest result", () => {
    expect(currentWinRun(goalSteps(season([1, 0], [0, 1], [2, 0], [1, 0], null)))).toBe(2);
    expect(currentWinRun(goalSteps(season([1, 0], [1, 1])))).toBe(0);
    expect(currentWinRun(goalSteps(season([1, 0], [2, 1])))).toBe(2);
    expect(currentWinRun([])).toBe(0);
  });

  it("finds the nearest played match under a finger", () => {
    const steps = goalSteps(season([1, 0], null, null, [2, 0], null, null));
    expect(nearestStep(steps, 0)).toBe(0);
    expect(nearestStep(steps, 2)).toBe(1);
    expect(nearestStep(steps, 5)).toBe(1);
  });
});
