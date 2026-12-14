import { describe, expect, it } from "vitest";
import type { LeagueRow } from "@/domain/home";
import { titleRaceOf } from "@/features/news/title-race";

const row = (teamId: string, rank: number, points: number, isBarca = false): LeagueRow => ({
  teamId,
  name: teamId,
  logoUrl: null,
  isBarca,
  rank,
  points,
  played: 17,
  won: null,
  drawn: null,
  lost: null,
  goalsFor: null,
  goalsAgainst: null,
  form: null,
});

describe("titleRaceOf", () => {
  it("leading: the rival is second, the gap is the lead", () => {
    const race = titleRaceOf([row("barca", 1, 48, true), row("madrid", 2, 40), row("atleti", 3, 35)]);
    expect(race).toMatchObject({ leading: true, gap: 8, rival: { teamId: "madrid" } });
  });

  it("level at the top: still leading, gap zero", () => {
    const race = titleRaceOf([row("barca", 1, 40, true), row("madrid", 2, 40)]);
    expect(race).toMatchObject({ leading: true, gap: 0 });
  });

  it("chasing: the rival is the leader, the gap is how far behind", () => {
    const race = titleRaceOf([row("madrid", 1, 45), row("atleti", 2, 42), row("barca", 3, 39, true)]);
    expect(race).toMatchObject({ leading: false, gap: 6, rival: { teamId: "madrid" } });
  });

  it("nothing without Barça or without a rival", () => {
    expect(titleRaceOf([])).toBeNull();
    expect(titleRaceOf([row("madrid", 1, 45)])).toBeNull();
    expect(titleRaceOf([row("barca", 1, 45, true)])).toBeNull();
  });
});
