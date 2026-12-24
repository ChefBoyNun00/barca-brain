import { z } from "zod";
import type { FeedKind, NewsLanguage, PressSide, ScoopJournalist } from "@/config/news";
import {
  NEWS_CATCH_ALL_TOPICS,
  NEWS_STORY_MIN_OUTLETS,
  NEWS_STORY_MIN_SOURCE_CHARS,
  PRESS_SIDES,
  SCOOP_JOURNALISTS,
} from "@/config/news";
import type { BriefingBullet, BriefingText, WriteupText } from "@/domain/news";
import type {
  HebrewHeadline,
  HeadlineToTranslate,
  StorySource,
  TopicToCheck,
  Translation,
  WrittenStory,
} from "@/server/news/types";
import type { FeedArticle } from "@/server/providers/types";
import type { Db } from "../client";

export type ArticleToStore = FeedArticle & {
  dedupeKey: string;
  pressSide: PressSide;
  kind: FeedKind;
  language: NewsLanguage;
  scoopBy: ScoopJournalist | null;
};

/** Returns true when the article was new. Either unique column can reject a repeat. */
export async function insertArticle(db: Db, article: ArticleToStore): Promise<boolean> {
  const { rows } = await db.query(
    `insert into news_articles
       (url, dedupe_key, outlet, press_side, title_original, snippet_original, published_at,
        kind, language, scoop_by, video_id, author, audio_url, image_url)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     on conflict do nothing
     returning id`,
    [
      article.url,
      article.dedupeKey,
      article.outlet,
      article.pressSide,
      article.title,
      article.snippet,
      article.publishedAt,
      article.kind,
      article.language,
      article.scoopBy,
      article.videoId ?? null,
      article.author ?? null,
      article.audioUrl ?? null,
      article.imageUrl ?? null,
    ],
  );
  if (rows.length > 0) return true;
  // Already stored: still give it the feed's photo if it has none yet (rows saved before the
  // photo column existed, or a feed that added the photo later). Never replaces a photo.
  if (article.imageUrl) {
    await db.query(
      `update news_articles set image_url = $2 where url = $1 and image_url is null`,
      [article.url, article.imageUrl],
    );
  }
  return false;
}

const UntranslatedSchema = z.array(
  z.object({
    id: z.string(),
    outlet: z.string(),
    title_original: z.string(),
    snippet_original: z.string().nullable(),
  }),
);

/** The `readFirst` outlets come first, so a run that hits its limit has read the best reporting. */
export async function getUntranslatedArticles(
  db: Db,
  maxAgeDays: number,
  limit: number,
  readFirst: readonly string[],
) {
  const { rows } = await db.query(
    `select id, outlet, title_original, snippet_original from news_articles
     where kind = 'article' and translated_at is null
       and published_at > now() - make_interval(days => $1)
     order by (outlet = any($3::text[])) desc, published_at desc
     limit $2`,
    [maxAgeDays, limit, readFirst],
  );
  return UntranslatedSchema.parse(rows).map((row) => ({
    id: row.id,
    outlet: row.outlet,
    title: row.title_original,
    snippet: row.snippet_original,
  }));
}

export async function saveTranslation(db: Db, translation: Translation): Promise<void> {
  await db.query(
    `update news_articles set
       is_relevant = $2, title_en = $3, summary_en = $4, category = $5, certainty = $6,
       topic = $7, player_names = $8, translated_at = now()
     where id = $1`,
    [
      translation.id,
      translation.relevant,
      translation.titleEn,
      translation.summaryEn,
      translation.category,
      translation.certainty,
      translation.topic,
      translation.players,
    ],
  );
}

/** Topics in recent use, so the same story keeps the same label across runs. */
export async function getRecentTopics(db: Db, days: number, limit: number): Promise<string[]> {
  const { rows } = await db.query(
    `select topic from news_articles
     where topic is not null and published_at > now() - make_interval(days => $1)
     group by topic
     order by max(published_at) desc
     limit $2`,
    [days, limit],
  );
  return z
    .array(z.object({ topic: z.string() }))
    .parse(rows)
    .map((row) => row.topic);
}

const TopicToCheckSchema = z.array(
  z.object({ topic: z.string(), articles: z.number(), headlines: z.array(z.string()) }),
);

/** The newest story labels, with a few headlines each, to look for one story under two labels. */
export async function getTopicsToCheck(
  db: Db,
  days: number,
  limit: number,
  headlines: number,
): Promise<TopicToCheck[]> {
  const { rows } = await db.query(
    `select topic, count(*)::int as articles,
            (array_agg(title_en order by published_at desc))[1:$3] as headlines
     from news_articles
     where kind = 'article' and is_relevant and topic is not null and title_en is not null
       and topic <> all($4::text[])
       and published_at > now() - make_interval(days => $1)
     group by topic
     order by max(published_at) desc
     limit $2`,
    [days, limit, headlines, NEWS_CATCH_ALL_TOPICS],
  );
  return TopicToCheckSchema.parse(rows);
}

/**
 * Moves every article from the repeat labels onto the one kept, in one go. The repeats' write-ups
 * go too: they described part of the story, and the kept label is rewritten with all of it.
 */
export async function mergeTopics(db: Db, into: string, from: string[]): Promise<void> {
  await db.query(`update news_articles set topic = $1 where topic = any($2::text[])`, [into, from]);
  await db.query(`delete from news_stories where topic = any($1::text[])`, [from]);
}

/** Every outlet with an article stored, so the job can check each one against the trusted list. */
export async function getStoredOutlets(db: Db): Promise<string[]> {
  const { rows } = await db.query(`select distinct outlet from news_articles`);
  return z
    .array(z.object({ outlet: z.string() }))
    .parse(rows)
    .map((row) => row.outlet);
}

/** Removes every article from these outlets. Returns how many went. */
export async function deleteNewsFrom(db: Db, outlets: string[]): Promise<number> {
  if (outlets.length === 0) return 0;
  const { rows } = await db.query(
    `with gone as (delete from news_articles where outlet = any($1::text[]) returning 1)
     select count(*)::int as count from gone`,
    [outlets],
  );
  return z.array(z.object({ count: z.number() })).parse(rows)[0]?.count ?? 0;
}

export async function getSquadNames(db: Db, season: number): Promise<string[]> {
  const { rows } = await db.query(
    `select distinct p.name from players p
     join squad_memberships m on m.player_id = p.id
     where m.season = $1
     order by p.name`,
    [season],
  );
  return z
    .array(z.object({ name: z.string() }))
    .parse(rows)
    .map((row) => row.name);
}

const StoryForBriefingSchema = z.array(
  z.object({
    topic: z.string().nullable(),
    title_en: z.string(),
    summary_en: z.string().nullable(),
    outlet: z.string(),
    certainty: z.string().nullable(),
  }),
);

/**
 * The reports a briefing is written from: stories several outlets carry, the most widely reported
 * first. One outlet's lone headline is left out: it says too little to retell without guessing.
 */
export async function getStoriesForBriefing(
  db: Db,
  windowHours: number,
  limit: number,
  reportsPerStory: number,
) {
  const { rows } = await db.query(
    `with recent as (
       select topic, title_en, summary_en, outlet, certainty, published_at,
         row_number() over (partition by topic order by summary_en is null, published_at desc) as place
       from news_articles
       where is_relevant and title_en is not null
         and published_at > now() - make_interval(hours => $1)
         and topic is not null and topic <> all($4)
     ), stories as (
       select topic, count(distinct outlet) as outlets, max(published_at) as latest
       from recent group by topic having count(distinct outlet) >= $5
     )
     select r.topic, r.title_en, r.summary_en, r.outlet, r.certainty
     from recent r join stories s using (topic)
     where r.place <= $3
     order by s.outlets desc, s.latest desc, r.topic, r.place
     limit $2`,
    [windowHours, limit, reportsPerStory, NEWS_CATCH_ALL_TOPICS, NEWS_STORY_MIN_OUTLETS],
  );
  return StoryForBriefingSchema.parse(rows).map((row) => ({
    topic: row.topic,
    title: row.title_en,
    summary: row.summary_en,
    outlet: row.outlet,
    certainty: row.certainty,
  }));
}

/**
 * True when no briefing was written since the last time the clock passed `fromHour` in that time
 * zone. Postgres does the clock maths, so summer time is handled.
 */
export async function isBriefingDue(db: Db, now: Date, timeZone: string, fromHour: number): Promise<boolean> {
  const { rows } = await db.query(
    `select coalesce(
       max(created_at) < (
         date_trunc('day', ($1::timestamptz at time zone $2) - make_interval(hours => $3))
         + make_interval(hours => $3)
       ) at time zone $2,
       true
     ) as due from news_briefings`,
    [now.toISOString(), timeZone, fromHour],
  );
  return z.array(z.object({ due: z.boolean() })).parse(rows)[0]?.due ?? true;
}

export async function saveBriefing(
  db: Db,
  briefing: { headline: string; bullets: BriefingBullet[]; storyCount: number },
): Promise<void> {
  await db.query(`insert into news_briefings (headline, bullets, story_count) values ($1, $2, $3)`, [
    briefing.headline,
    JSON.stringify(briefing.bullets),
    briefing.storyCount,
  ]);
}

const TopicToWriteSchema = z.array(
  z.object({ topic: z.string(), coverage: z.number(), latest: z.coerce.date() }),
);

/**
 * Stories with no write-up yet, or whose coverage changed since they were written: more arrived,
 * or some was removed (an untrusted outlet), so the write-up may quote a source that is gone.
 * Those with the most reports not yet in a write-up go first, so a capped run spends its budget on
 * new stories and big developments, not on rewriting a big story for one more report.
 * A story only one outlet ran, or with barely any text beyond its headlines, is not written: there
 * is nothing to tell yet. It is not shown either, until more coverage arrives.
 */
export async function getTopicsToWrite(db: Db, days: number, limit: number, styleSince: Date) {
  const { rows } = await db.query(
    `select a.topic, count(*)::int as coverage, max(a.published_at) as latest
     from news_articles a
     left join news_stories s on s.topic = a.topic
     where a.kind = 'article' and a.is_relevant and a.topic is not null
       and a.topic <> all($3::text[])
       and a.published_at > now() - make_interval(days => $1)
     group by a.topic, s.article_count, s.written_at
     having (s.article_count is null or s.article_count <> count(*) or s.written_at < $4)
        and count(distinct a.outlet) >= $5
        and sum(length(coalesce(a.snippet_original, ''))) >= $6
     order by count(*) filter (where s.written_at is null or a.translated_at > s.written_at) desc,
              count(*) desc, max(a.published_at) desc
     limit $2`,
    [days, limit, NEWS_CATCH_ALL_TOPICS, styleSince, NEWS_STORY_MIN_OUTLETS, NEWS_STORY_MIN_SOURCE_CHARS],
  );
  return TopicToWriteSchema.parse(rows);
}

/** Noted before Claude is asked, so a write-up that fails half way is counted too: it was paid for. */
export async function noteStoryWrite(db: Db, topic: string): Promise<void> {
  await db.query(`insert into news_story_writes (topic) values ($1)`, [topic]);
}

/** How many write-ups were asked for in the last day, rewrites included: each one costs the same. */
export async function countStoriesWrittenToday(db: Db): Promise<number> {
  const { rows } = await db.query(
    `select count(*)::int as n from news_story_writes where started_at > now() - interval '24 hours'`,
  );
  return z.array(z.object({ n: z.number() })).parse(rows)[0]?.n ?? 0;
}

const ArticleMatchSchema = z.array(
  z.object({
    id: z.string(),
    outlet: z.string(),
    title_original: z.string(),
    snippet_original: z.string().nullable(),
    translated: z.boolean(),
  }),
);

/**
 * Recent articles that mention every one of the words, in the original or the English text. The
 * words are matched as plain text: a % or _ typed on a phone is not a wildcard.
 */
export async function getArticlesMatching(db: Db, words: string[], days: number, limit: number) {
  const patterns = words.map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  const { rows } = await db.query(
    `select id, outlet, title_original, snippet_original, translated_at is not null as translated
     from news_articles
     where kind = 'article' and published_at > now() - make_interval(days => $1)
       and not exists (
         select 1 from unnest($3::text[]) as pattern
         where not (title_original ilike pattern or coalesce(snippet_original, '') ilike pattern
                    or coalesce(title_en, '') ilike pattern or coalesce(summary_en, '') ilike pattern)
       )
     order by published_at desc
     limit $2`,
    [days, limit, patterns],
  );
  return ArticleMatchSchema.parse(rows).map((row) => ({
    id: row.id,
    outlet: row.outlet,
    title: row.title_original,
    snippet: row.snippet_original,
    translated: row.translated,
  }));
}

/**
 * The stories these articles belong to, with their coverage, for a story asked for by hand: unlike
 * getTopicsToWrite it does not skip one already written, so asking again rewrites it.
 */
export async function getTopicsOfArticles(db: Db, articleIds: string[], days: number) {
  const { rows } = await db.query(
    `select a.topic, count(*)::int as coverage, max(a.published_at) as latest
     from news_articles a
     where a.kind = 'article' and a.is_relevant and a.topic is not null
       and a.topic <> all($3::text[])
       and a.published_at > now() - make_interval(days => $1)
       and a.topic in (select topic from news_articles where id::text = any($2::text[]))
     group by a.topic
     order by count(*) desc`,
    [days, articleIds, NEWS_CATCH_ALL_TOPICS],
  );
  return TopicToWriteSchema.parse(rows);
}

const StorySourceRowSchema = z.object({
  outlet: z.string(),
  // From the one list in config, so a new side (Israel was missed here) can never be refused.
  press_side: z.enum(PRESS_SIDES),
  published_at: z.coerce.date(),
  title_en: z.string(),
  summary_en: z.string().nullable(),
  title_original: z.string(),
  snippet_original: z.string().nullable(),
  certainty: z.string().nullable(),
  scoop_by: z.enum(SCOOP_JOURNALISTS.map((journalist) => journalist.id)).nullable(),
});

export async function getStorySources(
  db: Db,
  topic: string,
  limit: number,
): Promise<StorySource[]> {
  const { rows } = await db.query(
    `select outlet, press_side, published_at, title_en, summary_en, title_original,
            snippet_original, certainty, scoop_by
     from news_articles
     where kind = 'article' and is_relevant and topic = $1 and title_en is not null
     order by published_at desc
     limit $2`,
    [topic, limit],
  );
  return z
    .array(StorySourceRowSchema)
    .parse(rows)
    .map((row) => ({
      outlet: row.outlet,
      pressSide: row.press_side,
      publishedAt: row.published_at.toISOString(),
      headline: row.title_en,
      summary: row.summary_en,
      originalHeadline: row.title_original,
      originalSnippet: row.snippet_original,
      certainty: row.certainty,
      scoopBy: row.scoop_by,
    }));
}

export async function saveStory(
  db: Db,
  story: WrittenStory & { topic: string; articleCount: number; latestArticleAt: Date },
): Promise<void> {
  await db.query(
    `insert into news_stories
       (topic, headline, standfirst, body, key_facts, quotes, whats_next, certainty,
        article_count, latest_article_at, written_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())
     on conflict (topic) do update set
       headline = excluded.headline, standfirst = excluded.standfirst, body = excluded.body,
       key_facts = excluded.key_facts, quotes = excluded.quotes,
       whats_next = excluded.whats_next, certainty = excluded.certainty,
       article_count = excluded.article_count, latest_article_at = excluded.latest_article_at,
       written_at = now(), hebrew = null`,
    [
      story.topic,
      story.headline,
      story.standfirst,
      story.body,
      story.keyFacts,
      JSON.stringify(story.quotes),
      story.whatsNext,
      story.certainty,
      story.articleCount,
      story.latestArticleAt,
    ],
  );
}

export async function deleteOldNews(db: Db, keepDays: number): Promise<void> {
  await db.query(`delete from news_articles where published_at < now() - make_interval(days => $1)`, [
    keepDays,
  ]);
  await db.query(`delete from news_briefings where created_at < now() - make_interval(days => $1)`, [
    keepDays,
  ]);
  await db.query(
    `delete from news_stories where latest_article_at < now() - make_interval(days => $1)`,
    [keepDays],
  );
}

// ---------- Hebrew, for readers in Israel ----------

/**
 * Israeli outlets already write in Hebrew, so their own headline and snippet are the Hebrew text:
 * no translation needed. Returns how many articles it filled.
 */
export async function copyHebrewOriginals(db: Db): Promise<number> {
  const { rows } = await db.query(
    `update news_articles set title_he = title_original, summary_he = snippet_original
     where kind = 'article' and language = 'he' and title_he is null
     returning id`,
  );
  return rows.length;
}

const HeadlineRowSchema = z.array(
  z.object({ id: z.string(), title_en: z.string(), summary_en: z.string().nullable() }),
);

/**
 * Translated, relevant articles from outside Israel that have no Hebrew yet, newest first. Only those
 * a reader can open: their story has a write-up, or the newest briefing links to it. The rest would
 * be paid for and never seen; they get their Hebrew in the run that writes their story.
 */
export async function getArticlesWithoutHebrew(
  db: Db,
  maxAgeDays: number,
  limit: number,
): Promise<HeadlineToTranslate[]> {
  const { rows } = await db.query(
    `select id, title_en, summary_en from news_articles
     where kind = 'article' and is_relevant and title_en is not null and title_he is null
       and language <> 'he' and published_at > now() - make_interval(days => $1)
       and (exists (select 1 from news_stories s where s.topic = news_articles.topic)
            or topic in (
              select bullet->>'topic' from news_briefings b, jsonb_array_elements(b.bullets) bullet
              where b.created_at = (select max(created_at) from news_briefings)))
     order by published_at desc
     limit $2`,
    [maxAgeDays, limit],
  );
  return HeadlineRowSchema.parse(rows).map((row) => ({
    id: row.id,
    title: row.title_en,
    summary: row.summary_en,
  }));
}

export async function saveHebrewHeadline(db: Db, headline: HebrewHeadline): Promise<void> {
  await db.query(`update news_articles set title_he = $2, summary_he = $3 where id = $1`, [
    headline.id,
    headline.titleHe,
    headline.summaryHe,
  ]);
}

const StoryTextRowSchema = z.array(
  z.object({
    topic: z.string(),
    headline: z.string(),
    standfirst: z.string(),
    body: z.array(z.string()),
    key_facts: z.array(z.string()),
    quotes: z.array(z.object({ text: z.string(), speaker: z.string(), outlet: z.string() })),
    whats_next: z.string().nullable(),
  }),
);

/**
 * Write-ups with no Hebrew yet (new, or rewritten since), the most recent first. One written more than
 * `retryHours` ago has been refused many times over, so it is left alone.
 */
export async function getStoriesWithoutHebrew(
  db: Db,
  retryHours: number,
  limit: number,
): Promise<Array<WriteupText & { topic: string }>> {
  const { rows } = await db.query(
    `select topic, headline, standfirst, body, key_facts, quotes, whats_next from news_stories
     where hebrew is null and written_at > now() - make_interval(hours => $1)
     order by latest_article_at desc
     limit $2`,
    [retryHours, limit],
  );
  return StoryTextRowSchema.parse(rows).map((row) => ({
    topic: row.topic,
    headline: row.headline,
    standfirst: row.standfirst,
    body: row.body,
    keyFacts: row.key_facts,
    quotes: row.quotes,
    whatsNext: row.whats_next,
  }));
}

/**
 * Saves a story's Hebrew, but only onto the English it was translated from: if the story was
 * rewritten in between, the headline differs and nothing is saved, so it is retried next run.
 */
export async function saveStoryHebrew(
  db: Db,
  story: { topic: string; englishHeadline: string; hebrew: WriteupText },
): Promise<void> {
  await db.query(`update news_stories set hebrew = $3 where topic = $1 and headline = $2`, [
    story.topic,
    story.englishHeadline,
    JSON.stringify(story.hebrew),
  ]);
}

const BriefingTextRowSchema = z.array(
  z.object({
    id: z.string(),
    headline: z.string(),
    bullets: z.array(z.object({ text: z.string(), topic: z.string().nullable() })),
  }),
);

/** The latest briefing, if it has no Hebrew yet. Older briefings are never shown, so never translated. */
export async function getBriefingWithoutHebrew(
  db: Db,
): Promise<(BriefingText & { id: string }) | null> {
  const { rows } = await db.query(
    `select id, headline, bullets from news_briefings
     where hebrew is null and created_at = (select max(created_at) from news_briefings)`,
  );
  return BriefingTextRowSchema.parse(rows)[0] ?? null;
}

export async function saveBriefingHebrew(db: Db, id: string, hebrew: BriefingText): Promise<void> {
  await db.query(`update news_briefings set hebrew = $2 where id = $1`, [id, JSON.stringify(hebrew)]);
}
