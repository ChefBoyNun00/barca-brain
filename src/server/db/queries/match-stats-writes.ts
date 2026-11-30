import { MATCH_REPORT_VERSION, type HeadToHead, type MatchReport, type ScoutedMatch } from "@/domain/match-stats";
import type { Db } from "../client";

/**
 * Saves what one fetch found for one of our fixtures. A section that came back null keeps the
 * copy already stored, so a refresh that cannot read FotMob's numbers never wipes good ones.
 */
export async function saveMatchStats(
  db: Db,
  row: {
    fixtureId: string;
    provider: string;
    externalId: string;
    opponentExternalId: string;
    report: MatchReport | null;
    headToHead: HeadToHead | null;
  },
): Promise<void> {
  await db.query(
    `insert into match_stats
       (fixture_id, provider, external_id, opponent_external_id, stats, head_to_head, version, updated_at)
     values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, now())
     on conflict (fixture_id) do update set
       provider = excluded.provider,
       external_id = excluded.external_id,
       opponent_external_id = excluded.opponent_external_id,
       stats = coalesce(excluded.stats, match_stats.stats),
       head_to_head = coalesce(excluded.head_to_head, match_stats.head_to_head),
       version = case when excluded.stats is null then match_stats.version else excluded.version end,
       updated_at = excluded.updated_at`,
    [
      row.fixtureId,
      row.provider,
      row.externalId,
      row.opponentExternalId,
      row.report === null ? null : JSON.stringify(row.report),
      row.headToHead === null ? null : JSON.stringify(row.headToHead),
      row.report === null ? 1 : MATCH_REPORT_VERSION,
    ],
  );
}

/** One of the next opponent's recent matches. Replaced as a whole. */
export async function saveScoutedMatch(db: Db, provider: string, match: ScoutedMatch): Promise<void> {
  await db.query(
    `insert into scouting_matches
       (external_id, provider, team_external_id, kickoff_at, is_home, opponent_name, goals_for,
        goals_against, competition, report, version, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, now())
     on conflict (external_id) do update set
       provider = excluded.provider,
       team_external_id = excluded.team_external_id,
       kickoff_at = excluded.kickoff_at,
       is_home = excluded.is_home,
       opponent_name = excluded.opponent_name,
       goals_for = excluded.goals_for,
       goals_against = excluded.goals_against,
       competition = excluded.competition,
       report = excluded.report,
       version = excluded.version,
       updated_at = excluded.updated_at`,
    [
      match.externalId,
      provider,
      match.teamExternalId,
      match.kickoffAt.toISOString(),
      match.isHome,
      match.opponentName,
      match.goalsFor,
      match.goalsAgainst,
      match.competition,
      JSON.stringify(match.report),
      MATCH_REPORT_VERSION,
    ],
  );
}
