import { describe, expect, it } from "vitest";
import type { NewsBriefing } from "@/domain/news";
import { briefingInLanguage, israelDay, israelIsoDay, israelShortDate, storyPath } from "@/features/today/today";

const now = new Date("2026-12-10T06:00:00Z"); // 08:00 in Israel
const briefing: NewsBriefing = {
  createdAt: new Date("2026-12-10T04:26:00Z"),
  headline: "Raphinha's late winner sinks City",
  bullets: [{ text: "Barça won 2-1.", topic: "barca-city" }],
  storyCount: 5,
  hebrew: { headline: "שער מאוחר של ראפיניה", bullets: [{ text: "בארסה ניצחה 2–1.", topic: "barca-city" }] },
};

describe("the morning briefing", () => {
  it("shows the briefing in the reader's language", () => {
    expect(briefingInLanguage(briefing, "en", now, 24)?.headline).toBe("Raphinha's late winner sinks City");
    expect(briefingInLanguage(briefing, "he", now, 24)?.headline).toBe("שער מאוחר של ראפיניה");
  });

  it("never shows English to a Hebrew reader", () => {
    expect(briefingInLanguage({ ...briefing, hebrew: null }, "he", now, 24)).toBeNull();
    expect(briefingInLanguage({ ...briefing, hebrew: null }, "en", now, 24)).not.toBeNull();
  });

  it("hides a briefing old enough to describe old news", () => {
    const later = new Date(briefing.createdAt.getTime() + 24 * 3_600_000);
    expect(briefingInLanguage(briefing, "en", later, 24)).toBeNull();
    expect(briefingInLanguage(null, "en", now, 24)).toBeNull();
  });

  it("links a bullet to its story, but not a catch-all label", () => {
    expect(storyPath("barca-city")).toBe("/news/barca-city");
    expect(storyPath("other")).toBeNull();
    expect(storyPath(null)).toBeNull();
  });

  it("dates the page by the day in Israel, not on the server's clock", () => {
    const lateNightUtc = new Date("2026-12-10T23:30:00Z"); // already 11 December in Israel
    expect(israelShortDate(lateNightUtc)).toBe("11.12");
    expect(israelIsoDay(lateNightUtc)).toBe("2026-12-11");
    expect(israelDay(lateNightUtc, "en")).toBe("Friday 11 December");
  });
});
