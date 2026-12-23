import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGEND_FIRST, LEGEND_SEASONS } from "@/config/legends";
import { ALL_MOMENTS, BACKDROPS } from "@/config/moments";

// Final totals as published for each league season, so a slip in the match-by-match list shows.
const FINAL: Record<string, [points: number, goals: number]> = {
  "2004/05": [84, 73],
  "2008/09": [87, 105],
  "2009/10": [99, 98],
  "2010/11": [96, 95],
  "2012/13": [100, 115],
  "2014/15": [94, 110],
};

describe("the great seasons", () => {
  it("has a season to open on", () => {
    expect(LEGEND_SEASONS[LEGEND_FIRST]?.season).toBe("2008/09");
    expect(LEGEND_SEASONS.map((legend) => legend.season)).toEqual(Object.keys(FINAL));
  });

  it.each(LEGEND_SEASONS.map((legend) => [legend.season, legend] as const))("%s adds up", (season, legend) => {
    expect(legend.points).toHaveLength(38);
    const steps = legend.points.map((points, i) => points - (legend.points[i - 1] ?? 0));
    expect(steps.every((step) => step === 0 || step === 1 || step === 3)).toBe(true);
    expect([legend.points.at(-1), legend.goals]).toEqual(FINAL[season]);
  });
});

describe("the photos behind the scenes", () => {
  const shown = [...Object.values(BACKDROPS.insights), ...LEGEND_SEASONS.map((legend) => legend.moment)];

  it("are all on disk and all credited", () => {
    for (const moment of shown) {
      expect(existsSync(`public${moment.src}`), moment.src).toBe(true);
      expect(ALL_MOMENTS).toContain(moment);
      expect(moment.credit).toBeTruthy();
      expect(moment.label).toBeTruthy();
      expect(moment.labelHe).toMatch(/[\u05d0-\u05ea]/);
    }
  });
});
