import { FOTMOB_SHOWN } from "@/config/match-room";
import { NEWS_LISTED_DAYS, NEWS_PAGE_LIMIT } from "@/config/news";
import { getAppDatabase } from "@/server/db/app-database";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getSeasonReports } from "@/server/db/queries/match-stats";
import { getRecentArticles } from "@/server/db/queries/news";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { groupStories } from "../news/stories";
import { summariseSeason } from "../home/season-story";
import { withFotmobAssists } from "./fotmob-assists";

export async function getSquadData() {
  const scope = getCurrentTeamScope();
  const db = getAppDatabase();
  const [rawSquad, articles, matches, reports] = await Promise.all([
    getSquad(db, scope),
    // Full stories only, like the news page: other headlines have no Hebrew.
    getRecentArticles(db, NEWS_PAGE_LIMIT, null, { writtenWithinDays: NEWS_LISTED_DAYS }),
    getSeasonMatches(db, scope),
    // Only for the assists: FotMob's match reports count every one, not just scorers'.
    getSeasonReports(db, scope.season),
  ]);
  // Hidden like the rest of FotMob's data while FOTMOB_SHOWN is off.
  const { squad, source }: ReturnType<typeof withFotmobAssists> = FOTMOB_SHOWN
    ? withFotmobAssists(rawSquad, matches, reports)
    : { squad: rawSquad, source: "football-data" };
  return {
    now: new Date(),
    squad,
    assistSource: source,
    stories: groupStories(articles),
    teamGoals: summariseSeason(matches).goalsFor,
  };
}
