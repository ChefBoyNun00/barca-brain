import { SCOUTING_MATCHES } from "@/config/match-stats";
import type { SeasonMatch } from "@/domain/home";
import type { MatchReport } from "@/domain/match-stats";
import { getAppDatabase } from "@/server/db/app-database";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getLeagueTable } from "@/server/db/queries/league-table";
import { getNextMatchFacts, getScoutedMatches, getSeasonReports, getTeamCrests } from "@/server/db/queries/match-stats";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { getNextMatch, getPlayed } from "./insights";
import type { ReportedMatch } from "./tactics";

/** Barça's played matches that have a report, oldest first. */
export function toReportedMatches(matches: SeasonMatch[], reports: Map<string, MatchReport>): ReportedMatch[] {
  return getPlayed(matches).flatMap((match) => {
    const report = reports.get(match.id);
    return report
      ? [
          {
            id: match.id,
            opponent: match.opponent?.name ?? "",
            kickoffAt: match.kickoffAt,
            goalsFor: match.goalsFor,
            goalsAgainst: match.goalsAgainst,
            report,
          },
        ]
      : [];
  });
}

/** Everything the Insights page reads: matches, table, reports, and the next opponent's file. */
export async function getInsightsData(now: Date) {
  const scope = getCurrentTeamScope();
  const db = getAppDatabase();
  const [matches, table, reports, squad, crests] = await Promise.all([
    getSeasonMatches(db, scope),
    getLeagueTable(db, scope),
    getSeasonReports(db, scope.season),
    // Only for the players' photos.
    getSquad(db, scope),
    // Only for the clubs' crests.
    getTeamCrests(db),
  ]);
  const next = getNextMatch(matches, now);
  const nextFacts = next ? await getNextMatchFacts(db, next.id) : { headToHead: null, opponentExternalId: null };
  const scouted = nextFacts.opponentExternalId
    ? await getScoutedMatches(db, nextFacts.opponentExternalId, SCOUTING_MATCHES)
    : [];
  const opponentMatches: ReportedMatch[] = scouted
    .map((match) => ({
      id: match.externalId,
      opponent: match.opponentName,
      kickoffAt: match.kickoffAt,
      goalsFor: match.goalsFor,
      goalsAgainst: match.goalsAgainst,
      report: match.report,
    }))
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  return {
    matches,
    table,
    reports,
    squad,
    crests,
    barca: toReportedMatches(matches, reports),
    next,
    headToHead: nextFacts.headToHead,
    opponentMatches,
    scouted,
  };
}
