import {
  NEWS_EDITIONS,
  NEWS_PAGE_LIMIT,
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
 * Everything one edition of the news page shows. The Israeli edition also reads the world's
 * press, to say how big each story is abroad and what Israel has not picked up yet.
 * Each press is its own query, so Israel's fewer stories are never crowded out by the world's.
 * So are the world's stories in Hebrew: when translation falls behind, the newest articles are all
 * still in English, and would otherwise push every Hebrew one off the page.
 */
export async function getNewsData(edition: NewsEdition = "world") {
  const db = getAppDatabase();
  const israel = edition === "israel";
  const scope = getCurrentTeamScope();
  const [worldArticles, worldHebrewArticles, israelArticles, squad, briefing, table, tableUpdatedAt] = await Promise.all([
    getRecentArticles(db, NEWS_PAGE_LIMIT, NEWS_EDITIONS.world),
    israel ? [] : getRecentArticles(db, NEWS_PAGE_LIMIT, NEWS_EDITIONS.world, { inHebrew: true }),
    israel ? getRecentArticles(db, NEWS_PAGE_LIMIT, NEWS_EDITIONS.israel) : [],
    getSquad(db, scope),
    israel ? null : getLatestBriefing(db),
    getLeagueTable(db, scope),
    getLeagueTableUpdatedAt(db, scope),
  ]);
  const [world, worldInHebrew, local] = await Promise.all([
    toStories(db, worldArticles),
    toStories(db, worldHebrewArticles),
    toStories(db, israelArticles),
  ]);
  return { now: new Date(), world, worldInHebrew, israel: local, squad, briefing, table, tableUpdatedAt };
}
