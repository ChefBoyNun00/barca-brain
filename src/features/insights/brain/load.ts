// Reads everything the brain needs from the database. Used by the page (read-only role) and by
// the preview job (ingest role), so Claude is always given the numbers fans see.

import type { Db } from "@/server/db/client";
import { getCompetitionResults, getCompetitionScorers, getCompetitionStandings } from "@/server/db/queries/brain";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import { getLeagueTable } from "@/server/db/queries/league-table";
import type { BrainData } from "./build";

/** Null when Barça are not in the stored table yet (before the first ingest). */
export async function loadBrainData(db: Db, scope: TeamScope): Promise<BrainData | null> {
  const [matches, table, results, standings] = await Promise.all([
    getSeasonMatches(db, scope),
    getLeagueTable(db, scope),
    getCompetitionResults(db, scope.season),
    getCompetitionStandings(db, scope.season),
  ]);
  const barcaId = table.find((row) => row.isBarca)?.teamId;
  if (!barcaId) return null;
  // Scorers only for the teams the page talks about: Barça and the opponents in the results.
  const teamIds = [barcaId, ...new Set(matches.flatMap((m) => (m.opponent ? [m.opponent.id] : [])))];
  const scorers = await getCompetitionScorers(db, scope.season, teamIds);
  return { barcaId, matches, results, standings, scorers };
}
