// Writes for the whole-competition data behind the Insights page: every match and every listed
// scorer of La Liga and the Champions League, so any opponent can be profiled, not only Barça.

import type { DomainFixture, DomainScorer } from "@/domain/football";
import type { Db } from "../client";

/** Rows per insert: well under Postgres's limit of 65,535 parameters per statement. */
const CHUNK = 200;

const chunks = <T>(items: T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, index) => items.slice(index * CHUNK, (index + 1) * CHUNK));

/** `$1, $2…` placeholders for `rows` rows of `width` values each. */
const placeholders = (rows: number, width: number) =>
  Array.from(
    { length: rows },
    (_, row) => `(${Array.from({ length: width }, (_, column) => `$${row * width + column + 1}`).join(", ")})`,
  ).join(", ");

export type CompetitionMatchRow = {
  fixture: DomainFixture;
  homeTeamId: string;
  awayTeamId: string;
};

/** Inserts or updates every match by the provider's id. Running it twice leaves one row each. */
export async function upsertCompetitionMatches(
  db: Db,
  provider: string,
  competitionId: string,
  rows: CompetitionMatchRow[],
): Promise<number> {
  const width = 13;
  for (const part of chunks(rows)) {
    const values = part.flatMap(({ fixture, homeTeamId, awayTeamId }) => [
      provider,
      fixture.externalId,
      competitionId,
      fixture.season,
      fixture.round,
      fixture.kickoffAt,
      fixture.status,
      homeTeamId,
      awayTeamId,
      fixture.homeGoals,
      fixture.awayGoals,
      fixture.homeGoalsHalfTime,
      fixture.awayGoalsHalfTime,
    ]);
    await db.query(
      `insert into competition_matches (provider, external_id, competition_id, season, round,
         kickoff_at, status, home_team_id, away_team_id, home_goals, away_goals, home_goals_ht, away_goals_ht)
       values ${placeholders(part.length, width)}
       on conflict (provider, external_id) do update set
         competition_id = excluded.competition_id,
         season = excluded.season,
         round = excluded.round,
         kickoff_at = excluded.kickoff_at,
         status = excluded.status,
         home_team_id = excluded.home_team_id,
         away_team_id = excluded.away_team_id,
         home_goals = excluded.home_goals,
         away_goals = excluded.away_goals,
         home_goals_ht = excluded.home_goals_ht,
         away_goals_ht = excluded.away_goals_ht,
         updated_at = now()`,
      values,
    );
  }
  return rows.length;
}

/**
 * Replaces the competition's scorers for the season. Replaced, not merged, so a player the source
 * no longer lists (or who moved club) does not linger as someone's danger man.
 */
export async function replaceCompetitionScorers(
  db: Db,
  provider: string,
  scope: { competitionId: string; season: number },
  scorers: { scorer: DomainScorer; teamId: string }[],
): Promise<number> {
  await db.query(`delete from competition_scorers where provider = $1 and competition_id = $2 and season = $3`, [
    provider,
    scope.competitionId,
    scope.season,
  ]);
  // The source can list one player twice (a mid-season move); the first row, the current club, wins.
  const seen = new Set<string>();
  const unique = scorers.filter(({ scorer }) => {
    if (seen.has(scorer.player.externalId)) return false;
    seen.add(scorer.player.externalId);
    return true;
  });
  const width = 10;
  for (const part of chunks(unique)) {
    const values = part.flatMap(({ scorer, teamId }) => [
      provider,
      scorer.player.externalId,
      scope.competitionId,
      scope.season,
      teamId,
      scorer.player.name,
      scorer.matchesPlayed,
      scorer.goals,
      scorer.assists,
      scorer.penalties,
    ]);
    await db.query(
      `insert into competition_scorers (provider, player_external_id, competition_id, season, team_id,
         player_name, matches_played, goals, assists, penalties)
       values ${placeholders(part.length, width)}`,
      values,
    );
  }
  return unique.length;
}
