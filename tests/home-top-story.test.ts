import { describe, expect, it } from "vitest";
import { pickHomeNews } from "@/features/home/top-story";
import { attachWriteups, groupStories, type NewsStory } from "@/features/news/stories";
import type { NewsArticle, StoryWriteup } from "@/domain/news";

const now = new Date("2026-12-23T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

/** A story run by this many outlets, two hours ago unless told otherwise. */
function story(topic: string, outletCount: number, fields: Partial<NewsArticle> = {}, earlierOutlets = 0): NewsStory {
  const article: NewsArticle = {
    id: topic,
    url: `https://x.test/${topic}`,
    outlet: topic,
    pressSide: "barcelona",
    titleOriginal: topic,
    snippetOriginal: null,
    publishedAt: hoursAgo(2),
    titleEn: topic,
    summaryEn: null,
    titleHe: topic,
    summaryHe: null,
    category: "club",
    certainty: "news",
    topic,
    playerNames: [],
    language: "es",
    scoopBy: null,
    imageUrl: null,
    ...fields,
  };
  const writeup: StoryWriteup = {
    topic, headline: topic, standfirst: "s", body: ["Barça have agreed a new contract until 2031. ".repeat(10)],
    keyFacts: [], quotes: [], whatsNext: null, certainty: article.certainty ?? "news", articleCount: outletCount,
    writtenAt: now, hebrew: null,
  };
  const by = (outlet: string, publishedAt: Date): NewsArticle => ({
    ...article, id: `${topic}-${outlet}`, url: `https://x.test/${topic}-${outlet}`, outlet, publishedAt,
  });
  const reports = [
    ...Array.from({ length: outletCount }, (_, n) => by(`now${n}`, article.publishedAt)),
    ...Array.from({ length: earlierOutlets }, (_, n) => by(`then${n}`, hoursAgo(80))),
  ];
  const [grouped] = attachWriteups(groupStories(reports), [writeup]);
  return { ...grouped!, photo: { url: `https://x.test/${topic}.jpg`, outlet: topic } };
}

const topOf = (stories: NewsStory[]) => pickHomeNews(stories, now, "en").top?.id;

describe("home's top story", () => {
  it("is the one most outlets ran", () => {
    expect(topOf([story("small", 3), story("big", 18), story("middle", 10)])).toBe("big");
  });

  it("is never a rumour or an opinion while there is firm news", () => {
    expect(topOf([story("rumour", 30, { certainty: "rumour" }), story("opinion", 25, { certainty: "opinion" }), story("firm", 4)])).toBe("firm");
  });

  it("is from the last day, however big yesterday's news was", () => {
    expect(topOf([story("old", 40, { publishedAt: hoursAgo(30) }), story("today", 5)])).toBe("today");
  });

  it("counts only today's reports, so an old match with one late report does not lead", () => {
    expect(topOf([story("old-match", 1, {}, 23), story("today", 5)])).toBe("today");
  });

  it("needs a photo", () => {
    expect(topOf([{ ...story("plain", 20), photo: null }, story("pictured", 5)])).toBe("pictured");
  });

  it("still shows something on a quiet day", () => {
    expect(topOf([story("old", 4, { publishedAt: hoursAgo(40) })])).toBe("old");
    expect(pickHomeNews([], now, "en")).toEqual({ top: null, rest: [] });
  });

  it("is not repeated in the list under it", () => {
    const { top, rest } = pickHomeNews([story("a", 9), story("b", 8), story("c", 7), story("d", 6), story("e", 5)], now, "en");
    expect(rest).toHaveLength(3);
    expect(rest).not.toContain(top);
  });
});
