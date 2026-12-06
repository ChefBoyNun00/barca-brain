import { z } from "zod";
import type { LeagueRow } from "@/domain/home";
import type { Db } from "../client";
import { BARCA_CTE, type TeamScope } from "./home";

const LeagueRowSchema = z.object({
  team_id: z.string(),
  name: z.string(),
  logo_url: z.string().nullable(),
  is_barca: z.boolean(),
  rank: z.number(),
  points: z.number(),
  played: z.number().nullable(),
  won: z.number().nullable(),
  drawn: z.number().nullable(),
  lost: z.number().nullable(),
  goals_for: z.number().nullable(),
  goals_against: z.number().nullable(),
  form: z.string().nullable(),
});

/** The full league table, first place first. */
export async function getLeagueTable(db: Db, scope: TeamScope): Promise<LeagueRow[]> {
  const { rows } = await db.query(
    `${BARCA_CTE}
     select s.team_id, coalesce(t.short_name, t.name) as name, t.logo_url,
       coalesce(s.team_id = (select id from barca), false) as is_barca,
       s.rank, s.points, s.played, s.won, s.drawn, s.lost, s.goals_for, s.goals_against, s.form
     from standings s
     join teams t on t.id = s.team_id
     join competitions c on c.id = s.competition_id
     where s.season = $3 and c.type = 'league'
     order by s.rank asc`,
    [scope.provider, scope.teamExternalId, scope.season],
  );
  return z
    .array(LeagueRowSchema)
    .parse(rows)
    .map((row) => ({
      teamId: row.team_id,
      name: row.name,
      logoUrl: row.logo_url,
      isBarca: row.is_barca,
      rank: row.rank,
      points: row.points,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goals_for,
      goalsAgainst: row.goals_against,
      form: row.form,
    }));
}

/** When the league table was last written by the daily update, or null before the first one. */
export async function getLeagueTableUpdatedAt(db: Db, scope: TeamScope): Promise<Date | null> {
  const { rows } = await db.query(
    `select max(s.updated_at) as updated_at
     from standings s
     join competitions c on c.id = s.competition_id
     where s.season = $1 and c.type = 'league'`,
    [scope.season],
  );
  return z.array(z.object({ updated_at: z.date().nullable() })).parse(rows)[0]?.updated_at ?? null;
}

/**
 * What it takes to tell whether the table is missing a Barça league match: when Barça last kicked
 * off in the league (up to `before`), how many league matches they should have played by then,
 * and how many the table says they have. Postponed and cancelled matches do not count.
 */
export async function getTableRefreshState(
  db: Db,
  scope: TeamScope,
  before: Date,
): Promise<{ lastKickoffAt: Date | null; expectedPlayed: number; tablePlayed: number | null }> {
  const { rows } = await db.query(
    `${BARCA_CTE},
     league_matches as (
       select f.kickoff_at
       from fixtures f
       join barca on barca.id in (f.home_team_id, f.away_team_id)
       join competitions c on c.id = f.competition_id
       where f.season = $3 and c.type = 'league'
         and f.status not in ('postponed', 'cancelled')
         and f.kickoff_at <= $4
     )
     select
       (select max(kickoff_at) from league_matches) as last_kickoff_at,
       (select count(*)::int from league_matches) as expected_played,
       (select s.played from standings s
          join competitions c on c.id = s.competition_id
          join barca on barca.id = s.team_id
          where s.season = $3 and c.type = 'league'
          limit 1) as table_played`,
    [scope.provider, scope.teamExternalId, scope.season, before],
  );
  const [row] = z
    .array(
      z.object({
        last_kickoff_at: z.date().nullable(),
        expected_played: z.number(),
        table_played: z.number().nullable(),
      }),
    )
    .parse(rows);
  return {
    lastKickoffAt: row?.last_kickoff_at ?? null,
    expectedPlayed: row?.expected_played ?? 0,
    tablePlayed: row?.table_played ?? null,
  };
}
