import { HOME_NEWS_STORIES, HOME_TOP_STORY_CANDIDATES, HOME_TOP_STORY_HOURS } from "@/config/news";
import type { Language } from "@/i18n/dictionary";
import { certaintyOf, newestPerOutlet, orderForReader, photoOf, type NewsStory } from "../news/stories";

export type HomeNews = { top: NewsStory | null; rest: NewsStory[] };

/** Only the outlets that wrote about it since then: an old match with a late report is not today's news. */
const outletsSince = (story: NewsStory, since: number) =>
  newestPerOutlet(story.coverage).filter((article) => article.publishedAt.getTime() >= since).length;

/**
 * The biggest story of the day, and the next few. Biggest means the most outlets ran it in the last
 * day; a rumour or an opinion never leads, and it needs a photo, because it is drawn large. On a
 * quiet day nothing qualifies, and the news page's own first story leads.
 */
export function pickHomeNews(stories: NewsStory[], now: Date, language: Language): HomeNews {
  const ordered = orderForReader(stories, now, HOME_TOP_STORY_CANDIDATES, language);
  const since = now.getTime() - HOME_TOP_STORY_HOURS * 3_600_000;
  const biggest = ordered
    .filter((story) => {
      const certainty = certaintyOf(story);
      const firm = certainty !== "rumour" && certainty !== "opinion";
      return firm && photoOf(story) !== null && story.latestAt.getTime() >= since;
    })
    // A tie keeps the reader's order: the sort is stable.
    .sort((a, b) => outletsSince(b, since) - outletsSince(a, since))[0];
  const top = biggest ?? ordered[0] ?? null;
  return { top, rest: ordered.filter((story) => story !== top).slice(0, HOME_NEWS_STORIES) };
}
