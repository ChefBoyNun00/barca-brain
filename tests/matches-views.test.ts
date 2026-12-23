import { describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import { defaultView, inView, lastResult, viewOf } from "@/features/matches/views";

let n = 0;
function match(over: Partial<SeasonMatch>): SeasonMatch {
  n += 1;
  return {
    id: `m${n}`,
    kickoffAt: new Date(`2026-12-${String(n).padStart(2, "0")}T20:00:00Z`),
    status: "scheduled",
    competition: "Primera Division",
    isLeague: true,
    round: null,
    opponent: null,
    isHome: true,
    goalsFor: null,
    goalsAgainst: null,
    halfTimeFor: null,
    halfTimeAgainst: null,
    ...over,
  };
}
const played = (over: Partial<SeasonMatch> = {}) => match({ status: "finished", goalsFor: 2, goalsAgainst: 1, ...over });

describe("matches page views", () => {
  const season = [played(), played(), match({ status: "live" }), match({}), match({ status: "postponed" })];

  it("puts finished matches under Results and everything else under Upcoming", () => {
    expect(inView(season, "results")).toHaveLength(2);
    expect(inView(season, "upcoming")).toHaveLength(3);
    expect(viewOf(season[0]!)).toBe("results");
    expect(viewOf(season[2]!)).toBe("upcoming");
  });

  it("keeps the season's order inside a view", () => {
    const ids = inView(season, "results").map((m) => m.id);
    expect(ids).toEqual([...ids].sort());
  });

  it("opens on Upcoming while anything is still to come, and on Results once the season is over", () => {
    expect(defaultView(season)).toBe("upcoming");
    expect(defaultView([played(), played()])).toBe("results");
    expect(defaultView([])).toBe("upcoming");
  });

  it("finds the last played match, skipping a finished one with no score", () => {
    const a = played();
    const b = played();
    const noScore = match({ status: "finished" });
    expect(lastResult([a, b, noScore])?.id).toBe(b.id);
    expect(lastResult([match({})])).toBeNull();
  });
});
