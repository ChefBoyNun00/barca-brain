import { cache } from "react";
import { getAppDatabase } from "@/server/db/app-database";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getLatestBriefing } from "@/server/db/queries/news";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { getNextMatchIndex } from "../home/season-story";

/**
 * The morning page: the newest briefing and the next match. Cached for one request, so the link
 * preview and the page read the database once.
 */
export const getTodayData = cache(async () => {
  const now = new Date();
  const db = getAppDatabase();
  const [briefing, matches] = await Promise.all([
    getLatestBriefing(db),
    getSeasonMatches(db, getCurrentTeamScope()),
  ]);
  return { now, briefing, nextMatch: matches[getNextMatchIndex(matches, now)] ?? null };
});
