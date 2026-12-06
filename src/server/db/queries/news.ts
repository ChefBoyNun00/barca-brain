import { z } from "zod";
import { PRESS_SIDES, SCOOP_JOURNALISTS, type FeedKind, type PressSide } from "@/config/news";
import { STORY_TOPIC_PATTERN } from "@/config/site";
import {
  NEWS_CATEGORIES,
  NEWS_CERTAINTIES,
  type NewsArticle,
  type NewsBriefing,
  type NewsMedia,
  type StoryWriteup,
} from "@/domain/news";
import type { Db } from "../client";

const ArticleRowSchema = z.object({
  id: z.string(),
  url: z.string(),
  outlet: z.string(),
  press_side: z.enum(PRESS_SIDES),
  title_original: z.string(),
  snippet_original: z.string().nullable(),
  published_at: z.coerce.date(),
  title_en: z.string().nullable(),
  summary_en: z.string().nullable(),
  title_he: z.string().nullable(),
  summary_he: z.string().nullable(),
  category: z.enum(NEWS_CATEGORIES).nullable(),
  certainty: z.enum(NEWS_CERTAINTIES).nullable(),
  topic: z.string().nullable(),
  player_names: z.array(z.string()),
  language: z.enum(["es", "en", "he"]),
  scoop_by: z.enum(SCOOP_JOURNALISTS.map((journalist) => journalist.id)).nullable(),
  image_url: z.string().nullable(),
});

const ARTICLE_COLUMNS = `id, url, outlet, press_side, title_original, snippet_original,
  published_at, title_en, summary_en, title_he, summary_he, category, certainty, topic,
  player_names, language, scoop_by, image_url`;

const toArticles = (rows: unknown): NewsArticle[] =>
  z
    .array(ArticleRowSchema)
    .parse(rows)
    .map((row) => ({
      id: row.id,
      url: row.url,
      outlet: row.outlet,
      pressSide: row.press_side,
      titleOriginal: row.title_original,
      snippetOriginal: row.snippet_original,
      publishedAt: row.published_at,
      titleEn: row.title_en,
      summaryEn: row.summary_en,
      titleHe: row.title_he,
      summaryHe: row.summary_he,
      category: row.category,
      certainty: row.certainty,
      topic: row.topic,
      playerNames: row.player_names,
      language: row.language,
      scoopBy: row.scoop_by,
      imageUrl: row.image_url,
    }));

/**
 * Newest first, from some press sides or all. Articles judged off-topic are left out,
 * untranslated ones are kept. Filtering here, not after, so one country is never crowded out.
 */
export async function getRecentArticles(
  db: Db,
  limit: number,
  sides: readonly PressSide[] | null = null,
): Promise<NewsArticle[]> {
  const { rows } = await db.query(
    `select ${ARTICLE_COLUMNS} from news_articles
     where kind = 'article' and is_relevant is not false
       and ($2::text[] is null or press_side = any($2))
     order by published_at desc
     limit $1`,
    [limit, sides],
  );
  return toArticles(rows);
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

/** Searches English and Spanish text, newest first. */
export async function searchArticles(
  db: Db,
  search: { query: string; days: number; limit: number },
): Promise<NewsArticle[]> {
  const { rows } = await db.query(
    `select ${ARTICLE_COLUMNS} from news_articles
     where kind = 'article' and is_relevant is not false
       and published_at > now() - make_interval(days => $2)
       and (title_en ilike $1 or summary_en ilike $1 or title_original ilike $1
            or array_to_string(player_names, ' ') ilike $1)
     order by published_at desc
     limit $3`,
    [`%${escapeLike(search.query)}%`, search.days, search.limit],
  );
  return toArticles(rows);
}

const MediaRowSchema = z.object({
  id: z.string(),
  url: z.string(),
  outlet: z.string(),
  press_side: z.enum(PRESS_SIDES),
  title_original: z.string(),
  published_at: z.coerce.date(),
  video_id: z.string().nullable(),
  author: z.string().nullable(),
  audio_url: z.string().nullable(),
});

/** Club videos, fan threads or podcast episodes, newest first, from some press sides or all. */
export async function getRecentMedia(
  db: Db,
  kind: Exclude<FeedKind, "article">,
  limit: number,
  sides: readonly PressSide[] | null = null,
): Promise<NewsMedia[]> {
  const { rows } = await db.query(
    `select id, url, outlet, press_side, title_original, published_at, video_id, author, audio_url
     from news_articles
     where kind = $1 and ($3::text[] is null or press_side = any($3))
     order by published_at desc
     limit $2`,
    [kind, limit, sides],
  );
  return z
    .array(MediaRowSchema)
    .parse(rows)
    .map((row) => ({
      id: row.id,
      url: row.url,
      outlet: row.outlet,
      pressSide: row.press_side,
      title: row.title_original,
      publishedAt: row.published_at,
      videoId: row.video_id,
      author: row.author,
      audioUrl: row.audio_url,
    }));
}

const BulletsSchema = z.array(z.object({ text: z.string(), topic: z.string().nullable() }));

const BriefingRowSchema = z.object({
  created_at: z.coerce.date(),
  headline: z.string(),
  bullets: BulletsSchema,
  story_count: z.number(),
  hebrew: z.object({ headline: z.string(), bullets: BulletsSchema }).nullable(),
});

export async function getLatestBriefing(db: Db): Promise<NewsBriefing | null> {
  const { rows } = await db.query(
    `select created_at, headline, bullets, story_count, hebrew from news_briefings
     order by created_at desc limit 1`,
  );
  const row = z.array(BriefingRowSchema).parse(rows)[0];
  if (!row) return null;
  return {
    createdAt: row.created_at,
    headline: row.headline,
    bullets: row.bullets,
    storyCount: row.story_count,
    hebrew: row.hebrew,
  };
}

const QuotesSchema = z.array(z.object({ text: z.string(), speaker: z.string(), outlet: z.string() }));

/** The Hebrew write-up is stored as one JSON value, so it is checked like any outside input. */
const HebrewWriteupSchema = z.object({
  headline: z.string(),
  standfirst: z.string(),
  body: z.array(z.string()),
  keyFacts: z.array(z.string()),
  quotes: QuotesSchema,
  whatsNext: z.string().nullable(),
});

const StoryRowSchema = z.object({
  topic: z.string(),
  headline: z.string(),
  standfirst: z.string(),
  body: z.array(z.string()),
  key_facts: z.array(z.string()),
  quotes: QuotesSchema,
  whats_next: z.string().nullable(),
  hebrew: HebrewWriteupSchema.nullable(),
  certainty: z.enum(NEWS_CERTAINTIES),
  article_count: z.number(),
  written_at: z.coerce.date(),
});

const toWriteups = (rows: unknown): StoryWriteup[] =>
  z
    .array(StoryRowSchema)
    .parse(rows)
    .map((row) => ({
      topic: row.topic,
      headline: row.headline,
      standfirst: row.standfirst,
      body: row.body,
      keyFacts: row.key_facts,
      quotes: row.quotes,
      whatsNext: row.whats_next,
      certainty: row.certainty,
      articleCount: row.article_count,
      writtenAt: row.written_at,
      hebrew: row.hebrew,
    }));

const STORY_COLUMNS = `topic, headline, standfirst, body, key_facts, quotes, whats_next,
  certainty, article_count, written_at, hebrew`;

/** The write-ups for the given stories. Stories not written yet are simply missing. */
export async function getStoryWriteups(db: Db, topics: string[]): Promise<StoryWriteup[]> {
  if (topics.length === 0) return [];
  const { rows } = await db.query(
    `select ${STORY_COLUMNS} from news_stories where topic = any($1::text[])`,
    [topics],
  );
  return toWriteups(rows);
}

/** One story for its own page: the write-up, if there is one, and all its coverage. */
export async function getStoryPage(db: Db, topic: string, limit: number) {
  const [stories, articles] = await Promise.all([
    db.query(`select ${STORY_COLUMNS} from news_stories where topic = $1`, [topic]),
    db.query(
      `select ${ARTICLE_COLUMNS} from news_articles
       where kind = 'article' and is_relevant is not false and topic = $1
       order by published_at desc
       limit $2`,
      [topic, limit],
    ),
  ]);
  return { writeup: toWriteups(stories.rows)[0] ?? null, articles: toArticles(articles.rows) };
}

const SitemapStoryRowSchema = z.object({ topic: z.string(), written_at: z.coerce.date() });

/**
 * Stories worth a search engine's visit, newest first: written up, and with coverage left, since
 * a story page without any is "not found".
 */
export async function getSitemapStories(
  db: Db,
  limit: number,
): Promise<{ topic: string; writtenAt: Date }[]> {
  const { rows } = await db.query(
    `select topic, written_at from news_stories story
     where topic ~ $2 and exists (
       select 1 from news_articles article
       where article.topic = story.topic and article.kind = 'article'
         and article.is_relevant is not false)
     order by latest_article_at desc
     limit $1`,
    [limit, STORY_TOPIC_PATTERN],
  );
  return z
    .array(SitemapStoryRowSchema)
    .parse(rows)
    .map((row) => ({ topic: row.topic, writtenAt: row.written_at }));
}
