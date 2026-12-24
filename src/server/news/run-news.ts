import { DISPLAY_TIME_ZONE } from "@/config/display";
import { CURRENT_SEASON } from "@/config/football";
import {
  BRIEFING_FROM_HOUR,
  BRIEFING_MAX_STORIES,
  BRIEFING_MIN_STORIES,
  BRIEFING_REPORTS_PER_STORY,
  BRIEFING_WINDOW_HOURS,
  HEBREW_BATCH_SIZE,
  HEBREW_HEADLINES_PER_RUN,
  HEBREW_STORIES_PER_RUN,
  HEBREW_STORY_RETRY_HOURS,
  NEWS_KEEP_DAYS,
  NEWS_MAX_AGE_DAYS,
  NEWS_PICK_ARTICLES,
  NEWS_PICK_STORIES,
  NEWS_READ_FIRST,
  NEWS_RECENT_TOPICS_LIMIT,
  NEWS_STORIES_PER_DAY,
  NEWS_STORIES_PER_RUN,
  NEWS_STYLE_SINCE,
  NEWS_STORY_SOURCES_LIMIT,
  NEWS_TRANSLATE_BATCH_SIZE,
  NEWS_TOPIC_CHECK_HEADLINES,
  NEWS_TOPIC_CHECK_LIMIT,
  NEWS_TRANSLATE_PER_RUN,
  type NewsFeed,
} from "@/config/news";
import type { Db } from "@/server/db/client";
import {
  copyHebrewOriginals,
  countStoriesWrittenToday,
  deleteOldNews,
  deleteNewsFrom,
  getArticlesMatching,
  getArticlesWithoutHebrew,
  getBriefingWithoutHebrew,
  getRecentTopics,
  getSquadNames,
  getStoriesForBriefing,
  getStoriesWithoutHebrew,
  getStoredOutlets,
  getStorySources,
  getTopicsOfArticles,
  getTopicsToCheck,
  getTopicsToWrite,
  getUntranslatedArticles,
  insertArticle,
  isBriefingDue,
  mergeTopics,
  saveBriefing,
  saveBriefingHebrew,
  saveHebrewHeadline,
  noteStoryWrite,
  saveStory,
  saveStoryHebrew,
  saveTranslation,
} from "@/server/db/queries/news-writes";
import type { NewsProvider } from "@/server/providers/types";
import { prepareArticles, untrustedOutlets } from "./prepare";
import { planMerges } from "./same-stories";
import { isWomensReport, isWomensStory, nameWomen } from "./team";
import { isTrustedOutlet } from "./trusted";
import type { NewsAi } from "./types";

export type FeedResult = {
  feed: string;
  found: number;
  added: number;
  error?: string;
  /** Outlets a search found that are not on the trusted list, so were dropped. */
  untrusted?: string[];
};

/**
 * success: nothing went wrong. partial: some items failed and wait for the next run, while the rest
 * was saved. failed: the run did no useful work, so the job turns red and GitHub emails Daniel.
 */
export type NewsRunStatus = "success" | "partial" | "failed";

export type NewsRunResult = {
  status: NewsRunStatus;
  feeds: FeedResult[];
  translated: number;
  translationErrors: string[];
  /** Articles removed because their outlet is not trusted. */
  untrustedRemoved: number;
  /** Labels folded into another one because they were the same story. */
  topicsMerged: number;
  topicMergeError: string | null;
  storiesWritten: number;
  storyErrors: string[];
  briefing: "written" | "not needed" | "skipped" | "failed";
  /** The Hebrew pass: how many headlines and stories got their Hebrew this run. */
  hebrew: { copied: number; headlines: number; stories: number; briefing: boolean; errors: string[] };
};

type NewsDeps = {
  db: Db;
  provider: NewsProvider;
  /** Null when no API key is set: headlines are still stored, in Spanish. */
  ai: NewsAi | null;
  feeds: NewsFeed[];
  now?: Date;
};

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function collectFeed(db: Db, provider: NewsProvider, feed: NewsFeed, now: Date) {
  try {
    const fetched = await provider.fetchFeed(feed);
    const articles = prepareArticles(fetched, feed, now);
    let added = 0;
    for (const article of articles) {
      if (await insertArticle(db, article)) added += 1;
    }
    const untrusted = untrustedOutlets(fetched);
    return { feed: feed.id, found: articles.length, added, ...(untrusted.length > 0 && { untrusted }) };
  } catch (error) {
    return { feed: feed.id, found: 0, added: 0, error: messageOf(error) };
  }
}

type PendingArticle = Awaited<ReturnType<typeof getUntranslatedArticles>>[number];

/** Translates what is waiting, or only `chosen` when a story was asked for by hand. */
async function translateNew(db: Db, ai: NewsAi, chosen?: PendingArticle[]) {
  const pending =
    chosen ??
    (await getUntranslatedArticles(db, NEWS_MAX_AGE_DAYS, NEWS_TRANSLATE_PER_RUN, NEWS_READ_FIRST));
  const squad = await getSquadNames(db, CURRENT_SEASON);
  const errors: string[] = [];
  let translated = 0;

  for (let start = 0; start < pending.length; start += NEWS_TRANSLATE_BATCH_SIZE) {
    const batch = pending.slice(start, start + NEWS_TRANSLATE_BATCH_SIZE);
    try {
      const topics = await getRecentTopics(db, NEWS_MAX_AGE_DAYS, NEWS_RECENT_TOPICS_LIMIT);
      const wanted = new Map(batch.map((article) => [article.id, article]));
      for (const translation of await ai.translate(batch, { squad, topics })) {
        // Anything the model returns outside the batch is ignored, not written.
        const article = wanted.get(translation.id);
        if (!article) continue;
        const report = {
          originalHeadline: article.title,
          originalSnippet: article.snippet,
          outlet: article.outlet,
        };
        const titleEn = isWomensReport(report) ? nameWomen(translation.titleEn) : translation.titleEn;
        await saveTranslation(db, { ...translation, titleEn });
        translated += 1;
      }
    } catch (error) {
      // The batch stays untranslated, so the next run picks it up.
      errors.push(messageOf(error));
    }
  }
  return { translated, errors };
}

/**
 * One story under two labels shows twice on the page, so labels the model says are the same story
 * are folded into one before the write-ups. A failure only leaves the repeats for the next run.
 */
async function mergeSameStories(db: Db, ai: NewsAi) {
  try {
    const topics = await getTopicsToCheck(
      db,
      NEWS_MAX_AGE_DAYS,
      NEWS_TOPIC_CHECK_LIMIT,
      NEWS_TOPIC_CHECK_HEADLINES,
    );
    if (topics.length < 2) return { merged: 0, error: null };
    const merges = planMerges(await ai.sameStories(topics), topics);
    for (const { into, from } of merges) await mergeTopics(db, into, from);
    return { merged: merges.reduce((total, merge) => total + merge.from.length, 0), error: null };
  } catch (error) {
    return { merged: 0, error: messageOf(error) };
  }
}

/** Each story is written on its own, so one failure leaves the rest, and it is retried next run. */
async function writeStories(db: Db, ai: NewsAi, chosen?: Awaited<ReturnType<typeof getTopicsToWrite>>) {
  const topics =
    chosen ??
    (await getTopicsToWrite(db, NEWS_MAX_AGE_DAYS, NEWS_STORIES_PER_RUN, NEWS_STYLE_SINCE));
  const errors: string[] = [];
  let written = 0;
  let inHebrew = 0;
  for (const { topic, coverage, latest } of topics) {
    try {
      const sources = await getStorySources(db, topic, NEWS_STORY_SOURCES_LIMIT);
      if (sources.length === 0) continue;
      await noteStoryWrite(db, topic);
      const draft = await ai.writeStory(topic, sources);
      const story = isWomensStory(sources) ? { ...draft, headline: nameWomen(draft.headline) } : draft;
      // All the coverage counts, not only what was sent, so it is rewritten only when more arrives.
      // Hebrew is asked for before saving, because saving clears the old Hebrew: this way a Hebrew
      // reader is never shown English while a rewritten story waits for its turn.
      const { headline, standfirst, body, keyFacts, quotes, whatsNext } = story;
      const hebrew = await ai
        .storyToHebrew({ headline, standfirst, body, keyFacts, quotes, whatsNext })
        .catch(() => null); // writeHebrew retries it, and reports the error if it fails again
      await saveStory(db, { ...story, topic, articleCount: coverage, latestArticleAt: latest });
      if (hebrew) {
        await saveStoryHebrew(db, { topic, englishHeadline: headline, hebrew });
        inHebrew += 1;
      }
      written += 1;
    } catch (error) {
      errors.push(`${topic}: ${messageOf(error)}`);
    }
  }
  return { written, inHebrew, errors };
}

async function refreshBriefing(db: Db, ai: NewsAi, now: Date): Promise<NewsRunResult["briefing"]> {
  if (!(await isBriefingDue(db, now, DISPLAY_TIME_ZONE, BRIEFING_FROM_HOUR))) return "not needed";

  const stories = await getStoriesForBriefing(
    db,
    BRIEFING_WINDOW_HOURS,
    BRIEFING_MAX_STORIES,
    BRIEFING_REPORTS_PER_STORY,
  );
  if (stories.length < BRIEFING_MIN_STORIES) return "not needed";

  try {
    const briefing = await ai.writeBriefing(stories);
    await saveBriefing(db, { ...briefing, storyCount: stories.length });
    return "written";
  } catch {
    return "failed";
  }
}

/**
 * Hebrew for readers in Israel, after the English is done. Israeli outlets' own Hebrew is copied
 * as is; everything else is translated from our English. A failure is tried again next run, up to a
 * limit: an item without Hebrew is simply shown in English until then.
 */
async function writeHebrew(db: Db, ai: NewsAi | null): Promise<NewsRunResult["hebrew"]> {
  const result: NewsRunResult["hebrew"] = { copied: 0, headlines: 0, stories: 0, briefing: false, errors: [] };
  result.copied = await copyHebrewOriginals(db);
  if (!ai) return result;

  // Stories first: a rewritten story shows English until this is done, and headlines take longest.
  const unwritten = await getStoriesWithoutHebrew(db, HEBREW_STORY_RETRY_HOURS, HEBREW_STORIES_PER_RUN);
  for (const { topic, ...english } of unwritten) {
    try {
      const hebrew = await ai.storyToHebrew(english);
      await saveStoryHebrew(db, { topic, englishHeadline: english.headline, hebrew });
      result.stories += 1;
    } catch (error) {
      result.errors.push(`${topic}: ${messageOf(error)}`);
    }
  }

  const pending = await getArticlesWithoutHebrew(db, NEWS_MAX_AGE_DAYS, HEBREW_HEADLINES_PER_RUN);
  for (let start = 0; start < pending.length; start += HEBREW_BATCH_SIZE) {
    const batch = pending.slice(start, start + HEBREW_BATCH_SIZE);
    try {
      const wanted = new Set(batch.map((headline) => headline.id));
      for (const headline of await ai.headlinesToHebrew(batch)) {
        if (!wanted.has(headline.id)) continue;
        await saveHebrewHeadline(db, headline);
        result.headlines += 1;
      }
    } catch (error) {
      result.errors.push(`headlines: ${messageOf(error)}`);
    }
  }

  const briefing = await getBriefingWithoutHebrew(db);
  if (briefing) {
    try {
      const { id, ...english } = briefing;
      await saveBriefingHebrew(db, id, await ai.briefingToHebrew(english));
      result.briefing = true;
    } catch (error) {
      result.errors.push(`briefing: ${messageOf(error)}`);
    }
  }
  return result;
}

/**
 * Red only when the run did nothing useful: every feed failed, or Claude failed every time it was
 * asked (an empty credit balance, a rejected key). One story failing among several is "partial":
 * it waits for the next run, and the job stays green so a real outage still stands out.
 */
export function runStatus(run: {
  allFeedsFailed: boolean;
  translated: number;
  translationErrors: number;
  storiesWritten: number;
  storyErrors: number;
  briefing: NewsRunResult["briefing"];
}): NewsRunStatus {
  const translationDead = run.translationErrors > 0 && run.translated === 0;
  const storiesDead = run.storyErrors > 0 && run.storiesWritten === 0;
  if (run.allFeedsFailed || translationDead || storiesDead) return "failed";
  const anyError = run.translationErrors > 0 || run.storyErrors > 0 || run.briefing === "failed";
  return anyError ? "partial" : "success";
}

/** One feed failing never stops the others, and nothing here touches football data. */
export async function runNews({ db, provider, ai, feeds, now = new Date() }: NewsDeps) {
  const feedResults: FeedResult[] = [];
  for (const feed of feeds) feedResults.push(await collectFeed(db, provider, feed, now));
  // A site that got in before the trusted list existed, or was taken off it, goes at once.
  const stored = await getStoredOutlets(db);
  const untrusted = stored.filter((outlet) => !isTrustedOutlet(outlet));
  // Every outlet failing the check means the list is broken, not that all the press is spam.
  const untrustedRemoved = untrusted.length < stored.length ? await deleteNewsFrom(db, untrusted) : 0;

  const { translated, errors } = ai
    ? await translateNew(db, ai)
    : { translated: 0, errors: [] as string[] };
  // Only new articles can bring a new label, so nothing to check on a quiet run.
  const sameStories =
    ai && translated > 0 ? await mergeSameStories(db, ai) : { merged: 0, error: null };
  const stories = ai
    ? await writeStories(db, ai)
    : { written: 0, inHebrew: 0, errors: [] as string[] };
  const briefing = ai ? await refreshBriefing(db, ai, now) : "skipped";
  const hebrew = await writeHebrew(db, ai);
  hebrew.stories += stories.inHebrew;
  await deleteOldNews(db, NEWS_KEEP_DAYS);

  const status = runStatus({
    allFeedsFailed: feedResults.every((result) => result.error),
    translated,
    translationErrors: errors.length,
    storiesWritten: stories.written,
    storyErrors: stories.errors.length,
    briefing,
  });
  // A failed merge or Hebrew error never changes the status: the repeats show, or the item shows
  // in English, until the next run (an hour later) retries it. A red job for that would cry wolf.
  return {
    status,
    feeds: feedResults,
    translated,
    translationErrors: errors,
    untrustedRemoved,
    topicsMerged: sameStories.merged,
    topicMergeError: sameStories.error,
    storiesWritten: stories.written,
    storyErrors: stories.errors,
    briefing,
    hebrew,
  } satisfies NewsRunResult;
}

/** The most articles one asked-for story reads, so one phone tap can never cost a full run. */
const TOPIC_RUN_MAX_ARTICLES = 12;

export type TopicRunResult = {
  status: NewsRunStatus;
  /** Words as typed, after trimming. */
  words: string[];
  /** Articles that had every word. Zero means nothing was sent to Claude. */
  matched: number;
  translated: number;
  topics: string[];
  storiesWritten: number;
  errors: string[];
  hebrew: NewsRunResult["hebrew"];
};

export type PickRunResult = TopicRunResult & { briefing: NewsRunResult["briefing"] };

/** "Raphinha  contract" -> ["raphinha", "contract"]. Quotes and punctuation are dropped. */
export function wordsOf(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[\s"'`,;:]+/)
    .filter((word) => word.length > 0)
    .slice(0, 6);
}

/**
 * One story, on request: read the feeds (free), pick the articles that mention every word, and only
 * those go to Claude. The story is written even if it was written before, then put into Hebrew.
 * No briefing and no other stories, so the cost is a few calls, not a full run.
 */
export async function runNewsTopic(
  { db, provider, ai, feeds, now = new Date() }: NewsDeps & { ai: NewsAi },
  input: string,
): Promise<TopicRunResult> {
  const words = wordsOf(input);
  const empty = { words, matched: 0, translated: 0, topics: [], storiesWritten: 0, errors: [] as string[] };
  const noHebrew = { copied: 0, headlines: 0, stories: 0, briefing: false, errors: [] };
  if (words.length === 0) return { ...empty, status: "failed", errors: ["Type at least one word."], hebrew: noHebrew };

  const feedResults: FeedResult[] = [];
  for (const feed of feeds) feedResults.push(await collectFeed(db, provider, feed, now));
  const stored = await getStoredOutlets(db);
  const untrusted = stored.filter((outlet) => !isTrustedOutlet(outlet));
  if (untrusted.length < stored.length) await deleteNewsFrom(db, untrusted);

  const matches = await getArticlesMatching(db, words, NEWS_MAX_AGE_DAYS, TOPIC_RUN_MAX_ARTICLES);
  if (matches.length === 0) {
    const allFeedsFailed = feedResults.every((result) => result.error);
    return { ...empty, status: allFeedsFailed ? "failed" : "success", hebrew: noHebrew };
  }

  const { translated, errors } = await translateNew(
    db,
    ai,
    matches.filter((article) => !article.translated),
  );
  if (translated > 0) await mergeSameStories(db, ai);
  const topics = await getTopicsOfArticles(db, matches.map((article) => article.id), NEWS_MAX_AGE_DAYS);
  const stories = await writeStories(db, ai, topics);
  const hebrew = await writeHebrew(db, ai);
  hebrew.stories += stories.inHebrew;
  const allErrors = [...errors, ...stories.errors];

  const status = runStatus({
    allFeedsFailed: false,
    translated,
    translationErrors: errors.length,
    storiesWritten: stories.written,
    storyErrors: stories.errors.length,
    briefing: "not needed",
  });
  // Nothing relevant is not a failure: the words matched articles, none about Barça's own news.
  return {
    status,
    words,
    matched: matches.length,
    translated,
    topics: topics.map((topic) => topic.topic),
    storiesWritten: stories.written,
    errors: allErrors,
    hebrew,
  };
}

/**
 * No topic given: read the feeds (free), translate only the freshest few articles from the best
 * outlets, and write the story with the most coverage that is new or has grown. Asking again later
 * gives the next story, because one already written with the same coverage is skipped.
 * This is the hourly run, so it also keeps the Today page's briefing going.
 */
export async function runNewsPick({
  db,
  provider,
  ai,
  feeds,
  now = new Date(),
}: NewsDeps & { ai: NewsAi }): Promise<PickRunResult> {
  const feedResults: FeedResult[] = [];
  for (const feed of feeds) feedResults.push(await collectFeed(db, provider, feed, now));
  const stored = await getStoredOutlets(db);
  const untrusted = stored.filter((outlet) => !isTrustedOutlet(outlet));
  if (untrusted.length < stored.length) await deleteNewsFrom(db, untrusted);

  const pending = await getUntranslatedArticles(db, NEWS_MAX_AGE_DAYS, NEWS_PICK_ARTICLES, NEWS_READ_FIRST);
  const { translated, errors } = await translateNew(db, ai, pending);
  if (translated > 0) await mergeSameStories(db, ai);
  const room = NEWS_STORIES_PER_DAY - (await countStoriesWrittenToday(db));
  const topics =
    room > 0
      ? await getTopicsToWrite(db, NEWS_MAX_AGE_DAYS, Math.min(room, NEWS_PICK_STORIES), NEWS_STYLE_SINCE)
      : [];
  const stories = await writeStories(db, ai, topics);
  const briefing = await refreshBriefing(db, ai, now);
  const hebrew = await writeHebrew(db, ai);
  hebrew.stories += stories.inHebrew;

  const status = runStatus({
    allFeedsFailed: feedResults.every((result) => result.error),
    translated,
    translationErrors: errors.length,
    storiesWritten: stories.written,
    storyErrors: stories.errors.length,
    briefing,
  });
  return {
    status,
    words: [],
    matched: pending.length,
    translated,
    topics: topics.map((topic) => topic.topic),
    storiesWritten: stories.written,
    briefing,
    errors: [...errors, ...stories.errors],
    hebrew,
  };
}
