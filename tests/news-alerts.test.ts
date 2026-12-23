import { beforeEach, describe, expect, it } from "vitest";
import { NEWS_ALERT_MIN_OUTLETS, NEWS_ALERTS_PER_DAY } from "@/config/push";
import { saveSubscription } from "@/server/db/queries/push-subscriptions";
import type { AlertMessage } from "@/server/push/alert-text";
import { isNewsAlertHour, runNewsAlerts } from "@/server/push/news-alerts";
import { createEmptyDatabase } from "./helpers/ingested-database";

// 14:00 in Israel.
const now = new Date("2026-12-23T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

describe("breaking-news alerts", () => {
  let db: Awaited<ReturnType<typeof createEmptyDatabase>>;
  let sent: AlertMessage[];
  const run = (at = now) =>
    runNewsAlerts({ db: db.database, now: at, send: async (_subscription, message) => (sent.push(message), "sent") });

  async function story(
    topic: string,
    over: { outlets?: number; certainty?: string; category?: string; firstHours?: number; hebrew?: boolean } = {},
  ) {
    const { outlets = NEWS_ALERT_MIN_OUTLETS, certainty = "reported", category = "transfers", firstHours = 2, hebrew = true } = over;
    await db.pg.query(
      `insert into news_stories (topic, headline, standfirst, body, certainty, article_count, latest_article_at, hebrew)
       values ($1, $2, 's', '{b}', $3, $4, $5, $6)`,
      [topic, `English ${topic}`, certainty, outlets, now, hebrew ? JSON.stringify({ headline: `כותרת ${topic}` }) : null],
    );
    for (let n = 0; n < outlets; n += 1) {
      await db.pg.query(
        `insert into news_articles (url, dedupe_key, outlet, press_side, title_original, published_at, is_relevant, topic, category, kind)
         values ($1, $1, $2, 'barcelona', 't', $3, true, $4, $5, 'article')`,
        [`https://example.com/${topic}/${n}`, `outlet-${n}`, n === 0 ? hoursAgo(firstHours) : hoursAgo(1), topic, category],
      );
    }
  }

  beforeEach(async () => {
    db = await createEmptyDatabase();
    sent = [];
    const keys = { p256dh: "BNcRdreALRFXTkOO", auth: "tBHItJI5svbpez7K" };
    await saveSubscription(db.database, { endpoint: "https://fcm.googleapis.com/fcm/send/1", ...keys, language: "en" });
    await saveSubscription(db.database, { endpoint: "https://fcm.googleapis.com/fcm/send/2", ...keys, language: "he" });
  });

  it("tells each fan once, in their language, and opens the story", async () => {
    await story("signing");
    expect(await run()).toMatchObject({ due: 1, sent: 2 });
    expect(sent.map((message) => message.body).sort()).toEqual(["English signing", "כותרת signing"]);
    expect(sent[0]?.url).toBe("/news/signing");
    expect((await run()).due).toBe(0);
  });

  it("stays quiet for small, old, match and rumour stories, and one with no Hebrew yet", async () => {
    await story("small", { outlets: NEWS_ALERT_MIN_OUTLETS - 1 });
    await story("old", { firstHours: 20 });
    await story("report", { category: "match" });
    await story("gossip", { certainty: "rumour" });
    await story("english-only", { hebrew: false });
    expect((await run()).due).toBe(0);
  });

  it("sends something official even from a single outlet", async () => {
    await story("announcement", { outlets: 1, certainty: "official", category: "club" });
    expect((await run()).due).toBe(1);
  });

  it("stops at the daily limit, and sleeps at night in Israel", async () => {
    for (let n = 0; n <= NEWS_ALERTS_PER_DAY; n += 1) await story(`story-${n}`);
    expect((await run(new Date("2026-12-23T01:00:00Z"))).due).toBe(0);
    for (let n = 0; n < NEWS_ALERTS_PER_DAY; n += 1) expect((await run()).due).toBe(1);
    expect((await run()).due).toBe(0);
    expect([5, 6, 20, 21].map((hour) => isNewsAlertHour(new Date(Date.UTC(2026, 11, 23, hour))))).toEqual([false, true, true, false]);
  });
});
