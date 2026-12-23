import {
  NEWS_EDITIONS,
  NEWS_LISTED_ARTICLES_LIMIT,
  NEWS_LISTED_DAYS,
  type NewsEdition,
} from "@/config/news";
import type { NewsArticle } from "@/domain/news";
import { getAppDatabase } from "@/server/db/app-database";
import {
  getLatestBriefing,
  getOutletCounts,
  getRecentArticles,
  getStoryWriteups,
} from "@/server/db/queries/news";
import { getLeagueTable, getLeagueTableUpdatedAt } from "@/server/db/queries/league-table";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import type { Db } from "@/server/db/client";
import { attachWriteups, groupStories, hasStoryPage, type NewsStory } from "./stories";

async function toStories(db: Db, articles: NewsArticle[]): Promise<NewsStory[]> {
  const grouped = groupStories(articles);
  const topics = grouped.filter(hasStoryPage).map((story) => story.id);
  const [writeups, outletCounts] = await Promise.all([
    getStoryWriteups(db, topics),
    getOutletCounts(db, topics),
  ]);
  return attachWriteups(
    grouped.map((story) => ({ ...story, outletCount: outletCounts.get(story.id) ?? story.outletCount })),
    writeups,
  );
}

/**
 * Everything the news page shows for the editions asked for. Only written stories are read: most
 * articles never become one, and the newest of them would crowd the real stories out. Each press is
 * its own query too, so Israel's fewer stories are never crowded out by the world's.
 */
export async function getNewsData(editions: readonly NewsEdition[] = ["world"]) {
  const db = getAppDatabase();
  const scope = getCurrentTeamScope();
  const storiesOf = async (edition: NewsEdition) =>
    editions.includes(edition)
      ? toStories(
          db,
          await getRecentArticles(db, NEWS_LISTED_ARTICLES_LIMIT, NEWS_EDITIONS[edition], {
            writtenWithinDays: NEWS_LISTED_DAYS,
          }),
        )
      : [];
  const [world, israel, squad, briefing, table, tableUpdatedAt] = await Promise.all([
    storiesOf("world"),
    storiesOf("israel"),
    getSquad(db, scope),
    editions.includes("world") ? getLatestBriefing(db) : null,
    getLeagueTable(db, scope),
    getLeagueTableUpdatedAt(db, scope),
  ]);
  return { now: new Date(), world, israel, squad, briefing, table, tableUpdatedAt };
}
