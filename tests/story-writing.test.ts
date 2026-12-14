import { describe, expect, it } from "vitest";
import type { NewsArticle } from "@/domain/news";
import { groupStories, willBeWritten } from "@/features/news/stories";

const now = new Date();
const report = (changes: Partial<NewsArticle>) =>
  ({
    id: "a",
    topic: "gerard-martin-deal",
    outlet: "Mundo Deportivo",
    pressSide: "barcelona",
    publishedAt: now,
    snippetOriginal: null,
    playerNames: [],
    imageUrl: null,
    ...changes,
  }) as NewsArticle;

const story = (changes: Partial<NewsArticle>) => groupStories([report(changes)])[0]!;

describe("the 'being written' line", () => {
  it("shows when a report has a summary to write from", () => {
    expect(willBeWritten(story({ snippetOriginal: "El lateral renueva." }), now)).toBe(true);
  });

  it("is hidden for headlines only, catch-all topics and old stories", () => {
    expect(willBeWritten(story({}), now)).toBe(false);
    expect(willBeWritten(story({ topic: "other", snippetOriginal: "Texto." }), now)).toBe(false);
    const old = new Date(now.getTime() - 4 * 86_400_000);
    expect(willBeWritten(story({ publishedAt: old, snippetOriginal: "Texto." }), now)).toBe(false);
  });
});
