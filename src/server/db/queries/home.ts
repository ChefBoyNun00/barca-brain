import { z } from "zod";
import type { HomeStanding, MatchStatus, SeasonMatch } from "@/domain/home";
import { applyLive, LIVE_PHASES, type LiveRow } from "@/domain/live";
import type { Db } from "../client";

export type TeamScope = { provider: string; teamExternalId: string; season: number };

export const BARCA_CTE = `
  with barca as (
    select internal_id as id from external_ids
    where entity_type = 'team' and provider = $1 and external_id = $2
  )`;

const LastGoalSchema = z.object({
  player: z.string(),
  minute: z.number(),
  addedMinute: z.number().nullable(),
  forBarca: z.boolean(),
});

const MatchRowSchema = z.object({
  id: z.string(),
  kickoff_at: z.coerce.date(),
  status: z.enum(["scheduled", "live", "finished", "postponed", "cancelled"]),
  competition: z.string(),
  competition_type: z.string(),
  round: z.string().nullable(),
  opponent_id: z.string().nullable(),
  opponent_name: z.string().nullable(),
  opponent_logo: z.string().nullable(),
  is_home: z.boolean(),
  goals_for: z.number().nullable(),
  goals_against: z.number().nullable(),
  half_time_for: z.number().nullable(),
  half_time_against: z.number().nullable(),
  live_phase: z.enum(LIVE_PHASES).nullable(),
  live_minute: z.number().nullable(),
  live_for: z.number().nullable(),
  live_against: z.number().nullable(),
  live_last_goal: LastGoalSchema.nullable(),
  live_updated_at: z.coerce.date().nullable(),
});

function toLiveRow(row: z.infer<typeof MatchRowSchema>): LiveRow | null {
  if (row.live_phase === null || row.live_updated_at === null) return null;
  return {
    phase: row.live_phase,
    minute: row.live_minute,
    goalsFor: row.live_for,
    goalsAgainst: row.live_against,
    lastGoal: row.live_last_goal,
    updatedAt: row.live_updated_at,
  };
}

/**
 * Every Barça match of the season, oldest first, told from Barça's side, with the live score on top
 * of the one being played.
 */
export async function getSeasonMatches(db: Db, scope: TeamScope, now = new Date()): Promise<SeasonMatch[]> {
  const { rows } = await db.query(
    `${BARCA_CTE}
     select f.id, f.kickoff_at, f.status, c.name as competition, c.type as competition_type,
       f.round,
       o.id as opponent_id,
       coalesce(o.short_name, o.name) as opponent_name,
       o.logo_url as opponent_logo,
       f.home_team_id = barca.id as is_home,
       case when f.home_team_id = barca.id then f.home_goals else f.away_goals end as goals_for,
       case when f.home_team_id = barca.id then f.away_goals else f.home_goals end as goals_against,
       case when f.home_team_id = barca.id then f.home_goals_ht else f.away_goals_ht end
         as half_time_for,
       case when f.home_team_id = barca.id then f.away_goals_ht else f.home_goals_ht end
         as half_time_against,
       l.phase as live_phase, l.minute as live_minute,
       case when f.home_team_id = barca.id then l.home_goals else l.away_goals end as live_for,
       case when f.home_team_id = barca.id then l.away_goals else l.home_goals end as live_against,
       l.last_goal as live_last_goal, l.updated_at as live_updated_at
     from fixtures f
     join barca on barca.id in (f.home_team_id, f.away_team_id)
     join competitions c on c.id = f.competition_id
     left join live_matches l on l.fixture_id = f.id
     left join teams o on o.id =
       case when f.home_team_id = barca.id then f.away_team_id else f.home_team_id end
     where f.season = $3
     order by f.kickoff_at asc`,
    [scope.provider, scope.teamExternalId, scope.season],
  );
  return z
    .array(MatchRowSchema)
    .parse(rows)
    .map((row) => {
      const match: SeasonMatch = {
        id: row.id,
        kickoffAt: row.kickoff_at,
        status: row.status satisfies MatchStatus,
        competition: row.competition,
        isLeague: row.competition_type === "league",
        round: row.round,
        opponent:
          row.opponent_id === null || row.opponent_name === null
            ? null
            : { id: row.opponent_id, name: row.opponent_name, logoUrl: row.opponent_logo },
        isHome: row.is_home,
        goalsFor: row.goals_for,
        goalsAgainst: row.goals_against,
        halfTimeFor: row.half_time_for,
        halfTimeAgainst: row.half_time_against,
      };
      return applyLive(match, toLiveRow(row), now);
    });
}

const StandingRowSchema = z.object({
  competition: z.string(),
  rank: z.number(),
  points: z.number(),
  played: z.number().nullable(),
});

export async function getLeagueStanding(db: Db, scope: TeamScope): Promise<HomeStanding | null> {
  const { rows } = await db.query(
    `${BARCA_CTE}
     select c.name as competition, s.rank, s.points, s.played
     from standings s
     join barca on barca.id = s.team_id
     join competitions c on c.id = s.competition_id
     where s.season = $3 and c.type = 'league'
     limit 1`,
    [scope.provider, scope.teamExternalId, scope.season],
  );
  return z.array(StandingRowSchema).parse(rows)[0] ?? null;
}

export async function getLastSuccessfulIngestAt(db: Db, provider: string): Promise<Date | null> {
  const { rows } = await db.query(
    `select max(finished_at) as finished_at from ingest_runs
     where provider = $1 and status = 'success'`,
    [provider],
  );
  const schema = z.array(z.object({ finished_at: z.coerce.date().nullable() }));
  return schema.parse(rows)[0]?.finished_at ?? null;
}
