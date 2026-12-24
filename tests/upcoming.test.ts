import { describe, expect, it } from "vitest";
import type { MatchStatus, SeasonMatch } from "@/domain/home";
import { matchesAfterNext } from "@/features/home/upcoming";

const NOW = new Date("2026-12-24T12:00:00Z");

const match = (id: string, day: string, status: MatchStatus = "scheduled"): SeasonMatch => ({
  id,
  kickoffAt: new Date(`${day}T20:00:00Z`),
  status,
  competition: "Primera Division",
  isLeague: true,
  round: null,
  opponent: { id: "o", name: "Rival", logoUrl: null },
  isHome: true,
  goalsFor: null,
  goalsAgainst: null,
  halfTimeFor: null,
  halfTimeAgainst: null,
});

const ids = (matches: SeasonMatch[]) => matches.map(({ id }) => id);

describe("the matches after the next one", () => {
  it("leaves out the next match, which home already shows, and everything before it", () => {
    const season = [match("played", "2026-12-19", "finished"), match("next", "2027-01-02"), match("cup", "2027-01-07"), match("league", "2027-01-10")];
    expect(ids(matchesAfterNext(season, NOW, 6))).toEqual(["cup", "league"]);
  });

  it("skips a match that is postponed or cancelled", () => {
    const season = [match("next", "2027-01-02"), match("off", "2027-01-05", "postponed"), match("gone", "2027-01-06", "cancelled"), match("on", "2027-01-07")];
    expect(ids(matchesAfterNext(season, NOW, 6))).toEqual(["on"]);
  });

  it("stops at the limit", () => {
    const season = [match("next", "2027-01-02"), match("a", "2027-01-07"), match("b", "2027-01-10"), match("c", "2027-01-17")];
    expect(ids(matchesAfterNext(season, NOW, 2))).toEqual(["a", "b"]);
  });

  it("is empty when nothing follows the next match, or no match is left", () => {
    expect(matchesAfterNext([match("next", "2027-01-02")], NOW, 6)).toEqual([]);
    expect(matchesAfterNext([match("played", "2026-12-19", "finished")], NOW, 6)).toEqual([]);
  });
});
