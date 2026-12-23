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

const TEXT = "El lateral renueva hasta 2031 y seguirá en el primer equipo. ".repeat(10);
/** Two outlets on one story: the first report as given, the second a bare headline. */
const story = (changes: Partial<NewsArticle>) =>
  groupStories([report(changes), report({ ...changes, id: "b", outlet: "SPORT", snippetOriginal: null })])[0]!;

describe("the 'being written' line", () => {
  it("shows when two outlets ran the story and there is text to write from", () => {
    expect(willBeWritten(story({ snippetOriginal: TEXT }), now)).toBe(true);
  });

  it("is hidden for a single outlet, a line of text, catch-all topics and old stories", () => {
    expect(willBeWritten(groupStories([report({ snippetOriginal: TEXT })])[0]!, now)).toBe(false);
    expect(willBeWritten(story({ snippetOriginal: "El lateral renueva." }), now)).toBe(false);
    expect(willBeWritten(story({ topic: "other", snippetOriginal: TEXT }), now)).toBe(false);
    const old = new Date(now.getTime() - 4 * 86_400_000);
    expect(willBeWritten(story({ publishedAt: old, snippetOriginal: TEXT }), now)).toBe(false);
  });
});
