// Reads for the Insights page's whole-competition view: every result, table and scorer in
// Barça's competitions, and the stored match previews.

import { z } from "zod";
import type { CompetitionResult, CompetitionScorer, CompetitionStanding, MatchPreview } from "@/domain/brain";
import type { Db } from "../client";

const ResultRowSchema = z.object({
  id: z.string(),
  competition_id: z.string(),
  competition: z.string(),
  competition_type: z.string(),
  kickoff_at: z.coerce.date(),
  home_id: z.string(),
  home_name: z.string(),
  home_logo: z.string().nullable(),
  away_id: z.string(),
  away_name: z.string(),
  away_logo: z.string().nullable(),
  home_goals: z.number(),
  away_goals: z.number(),
  home_goals_ht: z.number().nullable(),
  away_goals_ht: z.number().nullable(),
});

/** Every finished match with a score in the season's competitions, oldest first. */
export async function getCompetitionResults(db: Db, season: number): Promise<CompetitionResult[]> {
  const { rows } = await db.query(
    `select m.id, m.competition_id, c.name as competition, c.type as competition_type, m.kickoff_at,
       h.id as home_id, coalesce(h.short_name, h.name) as home_name, h.logo_url as home_logo,
       a.id as away_id, coalesce(a.short_name, a.name) as away_name, a.logo_url as away_logo,
       m.home_goals, m.away_goals, m.home_goals_ht, m.away_goals_ht
     from competition_matches m
     join competitions c on c.id = m.competition_id
     join teams h on h.id = m.home_team_id
     join teams a on a.id = m.away_team_id
     where m.season = $1 and m.status = 'finished'
       and m.home_goals is not null and m.away_goals is not null
     order by m.kickoff_at asc, m.external_id asc`,
    [season],
  );
  return z
    .array(ResultRowSchema)
    .parse(rows)
    .map((row) => ({
      id: row.id,
      competitionId: row.competition_id,
      competition: row.competition,
      isLeague: row.competition_type === "league",
      kickoffAt: row.kickoff_at,
      home: { id: row.home_id, name: row.home_name, logoUrl: row.home_logo },
      away: { id: row.away_id, name: row.away_name, logoUrl: row.away_logo },
      homeGoals: row.home_goals,
      awayGoals: row.away_goals,
      homeGoalsHalfTime: row.home_goals_ht,
      awayGoalsHalfTime: row.away_goals_ht,
    }));
}

const RemainingRowSchema = z.object({
  competition_id: z.string(),
  kickoff_at: z.coerce.date(),
  home_id: z.string(),
  away_id: z.string(),
});

/** The league matches still to be played this season, soonest first. */
export async function getRemainingLeagueMatches(
  db: Db,
  season: number,
): Promise<{ competitionId: string; kickoffAt: Date; homeId: string; awayId: string }[]> {
  const { rows } = await db.query(
    `select m.competition_id, m.kickoff_at, m.home_team_id as home_id, m.away_team_id as away_id
     from competition_matches m
     join competitions c on c.id = m.competition_id
     where m.season = $1 and c.type = 'league' and m.status not in ('finished', 'cancelled', 'awarded')
     order by m.kickoff_at asc, m.external_id asc`,
    [season],
  );
  return z
    .array(RemainingRowSchema)
    .parse(rows)
    .map((row) => ({ competitionId: row.competition_id, kickoffAt: row.kickoff_at, homeId: row.home_id, awayId: row.away_id }));
}

const StandingRowSchema = z.object({
  competition_id: z.string(),
  team_id: z.string(),
  rank: z.number(),
  points: z.number(),
  played: z.number().nullable(),
});

/** Every competition's table this season, not only the league's. */
export async function getCompetitionStandings(db: Db, season: number): Promise<CompetitionStanding[]> {
  const { rows } = await db.query(
    `select competition_id, team_id, rank, points, played from standings where season = $1 order by rank asc`,
    [season],
  );
  return z
    .array(StandingRowSchema)
    .parse(rows)
    .map((row) => ({
      competitionId: row.competition_id,
      teamId: row.team_id,
      rank: row.rank,
      points: row.points,
      played: row.played,
    }));
}

const ScorerRowSchema = z.object({
  competition_id: z.string(),
  team_id: z.string(),
  player_name: z.string(),
  goals: z.number(),
  assists: z.number().nullable(),
  penalties: z.number().nullable(),
  matches_played: z.number().nullable(),
});

/** The listed scorers of the given teams, most goals first. */
export async function getCompetitionScorers(db: Db, season: number, teamIds: string[]): Promise<CompetitionScorer[]> {
  if (teamIds.length === 0) return [];
  const { rows } = await db.query(
    `select competition_id, team_id, player_name, goals, assists, penalties, matches_played
     from competition_scorers
     where season = $1 and team_id = any($2::uuid[])
     order by goals desc, coalesce(assists, 0) desc, player_name asc`,
    [season, teamIds],
  );
  return z
    .array(ScorerRowSchema)
    .parse(rows)
    .map((row) => ({
      competitionId: row.competition_id,
      teamId: row.team_id,
      name: row.player_name,
      goals: row.goals,
      assists: row.assists,
      penalties: row.penalties,
      matchesPlayed: row.matches_played,
    }));
}

const PreviewTextSchema = z.object({
  headline: z.string(),
  standfirst: z.string(),
  body: z.array(z.string()),
  keyFacts: z.array(z.string()),
});

const PreviewRowSchema = z.object({
  fixture_id: z.string(),
  model: z.string(),
  created_at: z.coerce.date(),
  preview_en: PreviewTextSchema,
  preview_he: PreviewTextSchema.nullable(),
});

/** The stored previews of these fixtures. */
export async function getMatchPreviews(db: Db, fixtureIds: string[]): Promise<Map<string, MatchPreview>> {
  if (fixtureIds.length === 0) return new Map();
  const { rows } = await db.query(
    `select fixture_id, model, created_at, preview_en, preview_he
     from match_previews where fixture_id = any($1::uuid[])`,
    [fixtureIds],
  );
  return new Map(
    z
      .array(PreviewRowSchema)
      .parse(rows)
      .map((row) => [
        row.fixture_id,
        { fixtureId: row.fixture_id, model: row.model, createdAt: row.created_at, en: row.preview_en, he: row.preview_he },
      ]),
  );
}
