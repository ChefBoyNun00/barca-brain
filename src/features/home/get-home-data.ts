import type { HomeData } from "@/domain/home";
import { getAppDatabase } from "@/server/db/app-database";
import {
  getLastSuccessfulIngestAt,
  getLeagueStanding,
  getSeasonMatches,
} from "@/server/db/queries/home";
import { getLeagueTable } from "@/server/db/queries/league-table";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";

/** In development, MOCK_NOW (an ISO time) lets you see match day on any date. Ignored in production. */
function getNow(): Date {
  const mock = process.env.NODE_ENV === "development" ? process.env.MOCK_NOW : undefined;
  const parsed = mock ? new Date(mock) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
}

export async function getHomeData(): Promise<HomeData> {
  const scope = getCurrentTeamScope();
  const db = getAppDatabase();
  const now = getNow();

  const [matches, standing, table, lastUpdatedAt] = await Promise.all([
    getSeasonMatches(db, scope, now),
    getLeagueStanding(db, scope),
    getLeagueTable(db, scope),
    getLastSuccessfulIngestAt(db, scope.provider),
  ]);

  return { now, matches, standing, table, lastUpdatedAt };
}

/** The squad with each player's goals, for the home page's top scorers. */
export async function getHomeSquad() {
  return getSquad(getAppDatabase(), getCurrentTeamScope());
}
