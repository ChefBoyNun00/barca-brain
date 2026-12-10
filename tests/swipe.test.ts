import { describe, expect, it } from "vitest";
import { isCommitted, isSwipePage, pageBeside, readDirection } from "@/components/swipe";
import { FOTMOB_SHOWN } from "@/config/match-room";
import { SECTIONS } from "@/config/sections";

/** Insights is built from FotMob's data, so it is in the bar only while that is switched on. */
const afterNews = FOTMOB_SHOWN ? "/insights" : "/matches";

describe("the top bar", () => {
  it("runs Home, News, Insights, Matches, Table, Squad, Club", () => {
    expect(SECTIONS.filter((section) => section.inBar).map((section) => section.href)).toEqual([
      "/", "/news", ...(FOTMOB_SHOWN ? ["/insights"] : []), "/matches", "/table", "/squad", "/club",
    ]);
  });

  it("leaves out Insights while FotMob's data is switched off", () => {
    expect(SECTIONS.some((section) => section.href === "/insights")).toBe(FOTMOB_SHOWN);
  });
});

describe("pageBeside", () => {
  it("goes to the next page on a swipe left in English", () => {
    expect(pageBeside("/news", -80, false)).toBe(afterNews);
    expect(pageBeside("/news", 80, false)).toBe("/");
  });

  it("is mirrored in Hebrew, like the top bar", () => {
    expect(pageBeside("/news", 80, true)).toBe(afterNews);
    expect(pageBeside("/news", -80, true)).toBe("/");
  });

  it("stops at both ends and inside a story or match", () => {
    expect(pageBeside("/", 80, false)).toBeNull();
    expect(pageBeside("/club", -80, false)).toBeNull();
    expect(pageBeside("/news/some-story", -80, false)).toBeNull();
    expect(isSwipePage("/matches/123")).toBe(false);
  });
});

describe("readDirection", () => {
  it("waits, then tells a swipe from a scroll", () => {
    expect(readDirection(5, 3)).toBe("undecided");
    expect(readDirection(-30, 8)).toBe("sideways");
    expect(readDirection(20, 18)).toBe("other");
    expect(readDirection(4, 40)).toBe("other");
  });
});

describe("isCommitted", () => {
  it("accepts a long drag or a short quick flick", () => {
    expect(isCommitted(-150, 0, 390)).toBe(true);
    expect(isCommitted(-60, -0.8, 390)).toBe(true);
  });

  it("refuses a short slow drag, and a finger flicking back", () => {
    expect(isCommitted(-60, -0.1, 390)).toBe(false);
    expect(isCommitted(-150, 0.8, 390)).toBe(false);
    expect(isCommitted(-60, 0.8, 390)).toBe(false);
  });
});
