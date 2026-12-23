import { z } from "zod";
import type { Db } from "../client";

export type BreakingStory = { topic: string; headline: string; headlineHe: string };

/**
 * Stories worth a notification: first reported within the last hours, written up in both languages,
 * and either official or run by enough outlets. Biggest first. Never one already sent.
 */
export async function getBreakingStories(
  db: Db,
  rule: { freshHours: number; minOutlets: number; categories: readonly string[]; now: Date },
): Promise<BreakingStory[]> {
  const { rows } = await db.query(
    `select s.topic, s.headline, s.hebrew->>'headline' as headline_he
     from news_stories s
     join news_articles a on a.topic = s.topic and a.kind = 'article' and a.is_relevant
     where s.hebrew->>'headline' is not null
       and not exists (select 1 from sent_news_alerts n where n.topic = s.topic)
     group by s.topic, s.headline, s.hebrew, s.certainty
     having min(a.published_at) > $1::timestamptz - make_interval(hours => $2)
       and (s.certainty = 'official'
            or (s.certainty in ('reported', 'news') and count(distinct a.outlet) >= $3))
       and mode() within group (order by a.category) = any($4::text[])
     order by count(distinct a.outlet) desc, max(a.published_at) desc`,
    [rule.now, rule.freshHours, rule.minOutlets, rule.categories],
  );
  return z
    .array(z.object({ topic: z.string(), headline: z.string(), headline_he: z.string() }))
    .parse(rows)
    .map((row) => ({ topic: row.topic, headline: row.headline, headlineHe: row.headline_he }));
}

export async function countNewsAlertsSince(db: Db, since: Date): Promise<number> {
  const { rows } = await db.query(`select count(*)::int as n from sent_news_alerts where sent_at > $1`, [since]);
  return z.array(z.object({ n: z.number() })).parse(rows)[0]?.n ?? 0;
}

/** True if this call claimed the story. False means another run already sent it. */
export async function claimNewsAlert(db: Db, topic: string, now: Date): Promise<boolean> {
  const { rows } = await db.query(
    `insert into sent_news_alerts (topic, sent_at) values ($1, $2) on conflict do nothing returning topic`,
    [topic, now],
  );
  return rows.length === 1;
}
