import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getNewsFreshness } from "@/server/db/queries/news";
import { NEWS_STALE_AFTER_HOURS } from "@/config/news";
import { newsProblems } from "@/server/news/health";
import { createEmptyDatabase } from "./helpers/ingested-database";

const now = new Date("2026-12-10T12:00:00Z");
const hoursBefore = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

describe("spotting stale news", () => {
  it("finds nothing wrong when articles keep arriving and getting translated", () => {
    expect(newsProblems({ newestFetchedAt: hoursBefore(1), oldestWaitingAt: hoursBefore(0.5) }, now, 6)).toEqual([]);
    expect(newsProblems({ newestFetchedAt: hoursBefore(1), oldestWaitingAt: null }, now, 6)).toEqual([]);
  });

  it("stays quiet through the planned night pause, but not through a missed morning", () => {
    // Last run 23:23, first run 06:23: seven hours without a new article is normal.
    const quietFor = (hours: number) =>
      newsProblems({ newestFetchedAt: hoursBefore(hours), oldestWaitingAt: null }, now, NEWS_STALE_AFTER_HOURS);
    expect(quietFor(7)).toEqual([]);
    expect(quietFor(9)).toHaveLength(1);
  });

  it("says the job stopped when no article was read for hours", () => {
    const problems = newsProblems({ newestFetchedAt: hoursBefore(9), oldestWaitingAt: null }, now, 6);
    expect(problems).toEqual(["No new article read for 9 hours: the news job is not running."]);
  });

  it("says translation is stuck when an article waits too long", () => {
    const problems = newsProblems({ newestFetchedAt: hoursBefore(1), oldestWaitingAt: hoursBefore(7) }, now, 6);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("waited 7 hours");
  });

  it("complains about an empty news table", () => {
    expect(newsProblems({ newestFetchedAt: null, oldestWaitingAt: null }, now, 6)).toHaveLength(1);
  });
});

describe("reading the news freshness", () => {
  let created: Awaited<ReturnType<typeof createEmptyDatabase>>;
  beforeAll(async () => {
    created = await createEmptyDatabase();
  }, 30_000);
  afterAll(() => created.pg.close());

  it("finds the newest article and the oldest one waiting for translation", async () => {
    await created.pg.exec(`
      insert into news_articles (url, dedupe_key, outlet, press_side, title_original, published_at, fetched_at, translated_at, kind, language)
      values
        ('https://a.test/1', 'k1', 'Sport', 'barcelona', 'Uno', now(), now() - interval '1 hour', now(), 'article', 'es'),
        ('https://a.test/2', 'k2', 'Sport', 'barcelona', 'Dos', now(), now() - interval '3 hours', null, 'article', 'es'),
        ('https://a.test/3', 'k3', 'Sport', 'barcelona', 'Tres', now() - interval '10 days', now() - interval '10 days', null, 'article', 'es');
    `);
    const freshness = await getNewsFreshness(created.database, 3);
    expect(freshness.newestFetchedAt).toBeInstanceOf(Date);
    const waitingHours = (Date.now() - (freshness.oldestWaitingAt?.getTime() ?? 0)) / 3_600_000;
    // The ten-day-old article is too old to translate, so it is not "waiting".
    expect(Math.round(waitingHours)).toBe(3);
  });
});
