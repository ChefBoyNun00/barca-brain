import { describe, expect, it } from "vitest";
import { buildCalendar } from "@/features/calendar/build-calendar";
import type { SeasonMatch } from "@/domain/home";

const match = (kickoffAt: string, round = "Matchday 20") =>
  ({
    id: "m1",
    kickoffAt: new Date(kickoffAt),
    status: "scheduled",
    competition: "Primera Division",
    round,
    isHome: false,
    opponent: { name: "CA Osasuna" },
    goalsFor: null,
    goalsAgainst: null,
  }) as unknown as SeasonMatch;

describe("the calendar file", () => {
  it("shows a match with no time yet as a whole day, not 02:00 at night", () => {
    const file = buildCalendar([match("2027-01-31T00:00:00Z")], new Date("2026-12-13T00:00:00Z"));
    expect(file).toContain("DTSTART;VALUE=DATE:20270131\r\n");
    expect(file).toContain("DTEND;VALUE=DATE:20270201\r\n");
    expect(file).toContain("time to be confirmed");
  });

  it("keeps the exact time when there is one, and escapes semicolons", () => {
    const file = buildCalendar([match("2026-12-19T20:00:00Z", "A; B")], new Date("2026-12-13T00:00:00Z"));
    expect(file).toContain("DTSTART:20261219T200000Z\r\n");
    expect(file).toContain("A\\; B");
  });
});
