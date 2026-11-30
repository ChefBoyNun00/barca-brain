import { getAppDatabase } from "@/server/db/app-database";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getLeagueTable } from "@/server/db/queries/league-table";
import { getHeadToHead, getSeasonMatchStats } from "@/server/db/queries/match-stats";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { getNextMatch } from "./insights";

/** Matches, the table, FotMob's team numbers and the next opponent's head-to-head. */
export async function getInsightsData(now: Date) {
  const scope = getCurrentTeamScope();
  const db = getAppDatabase();
  const [matches, table, stats] = await Promise.all([
    getSeasonMatches(db, scope),
    getLeagueTable(db, scope),
    getSeasonMatchStats(db, scope.season),
  ]);
  const next = getNextMatch(matches, now);
  const headToHead = next ? await getHeadToHead(db, next.id) : null;
  return { matches, table, stats, next, headToHead };
}
