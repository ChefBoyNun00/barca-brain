import { cache } from "react";
import { z } from "zod";
import { NEWS_RELATED_LIMIT, STORY_PAGE_SOURCES_LIMIT } from "@/config/news";
import { getAppDatabase } from "@/server/db/app-database";
import { getStoryPage } from "@/server/db/queries/news";
import { getNewsData } from "./get-news-data";
import { groupStories, isFullStory, topicOf, type NewsStory } from "./stories";

/** Topics are short hyphenated labels, accents included ("logroño"). Anything else is not a story. */
const TopicSchema = z.string().regex(/^[\p{Ll}\d][\p{Ll}\d-]{0,79}$/u);

/** An address with broken percent-encoding (like "%") is not a story, so it reads as not found rather than throwing. */
function decodeTopic(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** The story label in an address, or null when it cannot be one. */
export function parseTopic(raw: string): string | null {
  const decoded = decodeTopic(raw);
  return decoded === null ? null : (TopicSchema.safeParse(decoded.normalize("NFC")).data ?? null);
}

export const getStoryData = cache(async (rawTopic: string) => {
  const topic = parseTopic(rawTopic);
  if (topic === null) return null;

  const db = getAppDatabase();
  const [{ writeup, articles }, news] = await Promise.all([
    getStoryPage(db, topic, STORY_PAGE_SOURCES_LIMIT),
    getNewsData(),
  ]);
  const [grouped] = groupStories(articles);
  if (!grouped) return null;

  const story: NewsStory = { ...grouped, writeup };
  // Stories with Hebrew also have English, so these read properly in either language.
  const related = news.world
    .filter((other) => isFullStory(other, "he") && other.id !== story.id && topicOf(other) === topicOf(story))
    .slice(0, NEWS_RELATED_LIMIT);
  return { now: news.now, story, squad: news.squad, table: news.table, related };
});
