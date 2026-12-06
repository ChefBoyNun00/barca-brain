import { z } from "zod";
import {
  MATCH_REPORT_VERSION,
  type HeadToHead,
  type MatchReport,
  type ScoutedMatch,
  type SideStats,
} from "@/domain/match-stats";
import type { Db } from "../client";

// The stored JSON is checked on the way out too, so a row written by an older version of the
// import can never reach the page in a shape it does not expect. Older report versions are
// skipped: the next import run fetches them again.

const n = z.number().nullable();
const point = z.object({ along: z.number(), across: z.number() });

const SideStatsSchema = z.object({
  possession: n,
  xg: n,
  xgOpenPlay: n,
  xgSetPlay: n,
  shots: n,
  shotsOnTarget: n,
  shotsInsideBox: n,
  bigChances: n,
  bigChancesMissed: n,
  passes: n,
  accuratePasses: n,
  ownHalfPasses: n,
  oppositionHalfPasses: n,
  longBalls: n,
  accurateLongBalls: n,
  crosses: n,
  accurateCrosses: n,
  touchesInOppositionBox: n,
  corners: n,
  offsides: n,
  tackles: n,
  interceptions: n,
  clearances: n,
  keeperSaves: n,
  duelsWon: n,
  aerialsWon: n,
  dribbles: n,
  fouls: n,
}) satisfies z.ZodType<SideStats>;

const HalfSchema = z.object({ team: SideStatsSchema, opponent: SideStatsSchema });

const PlayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  started: z.boolean(),
  minutes: z.number(),
  slot: point.nullable(),
  average: point.nullable(),
  rating: n,
  goals: z.number(),
  assists: z.number(),
  xg: z.number(),
  xa: z.number(),
  shots: z.number(),
  chancesCreated: z.number(),
  passes: z.number(),
  accuratePasses: z.number(),
  finalThirdPasses: z.number(),
  touches: z.number(),
  boxTouches: z.number(),
  dribbles: z.number(),
  dribbleAttempts: z.number(),
  defensiveActions: z.number(),
  tackles: z.number(),
  interceptions: z.number(),
  recoveries: z.number(),
  duelsWon: z.number(),
  duelsLost: z.number(),
  aerialsWon: z.number(),
  dispossessed: z.number(),
  fouls: z.number(),
});

export const MatchReportSchema = z.object({
  version: z.literal(MATCH_REPORT_VERSION),
  formation: z.string().nullable(),
  opponentFormation: z.string().nullable(),
  coach: z.string().nullable(),
  team: SideStatsSchema,
  opponent: SideStatsSchema,
  halves: z.object({ first: HalfSchema, second: HalfSchema }).nullable(),
  goals: z
    .array(z.object({ minute: z.number(), addedMinute: n, forTeam: z.boolean() }))
    .nullable(),
  shots: z
    .array(
      z.object({
        minute: z.number(),
        player: z.string(),
        forTeam: z.boolean(),
        at: point,
        xg: z.number(),
        situation: z.enum(["open-play", "fast-break", "corner", "set-piece", "free-kick", "penalty"]),
        body: z.enum(["left", "right", "head", "other"]),
        result: z.enum(["goal", "saved", "missed", "blocked"]),
      }),
    )
    .nullable(),
  players: z.array(PlayerSchema).nullable(),
  passPairs: z.array(z.object({ from: z.string(), to: z.string(), count: z.number() })).nullable(),
  lanes: z.object({ left: z.number(), centre: z.number(), right: z.number() }).nullable(),
  momentum: z.array(z.number()).nullable(),
  substitutions: z
    .array(
      z.object({
        minute: z.number(),
        on: z.string(),
        off: z.string().nullable(),
        reason: z.enum(["tactical", "injury", "other"]),
      }),
    )
    .nullable(),
}) satisfies z.ZodType<MatchReport>;

const HeadToHeadSchema = z.object({
  meetings: z.array(
    z.object({
      kickoffAt: z.coerce.date(),
      competition: z.string(),
      isHome: z.boolean(),
      goalsFor: z.number(),
      goalsAgainst: z.number(),
    }),
  ),
});

export type StoredStatus = { hasReport: boolean; hasHeadToHead: boolean; hasOpponent: boolean; updatedAt: Date };

/** What the import already has for these fixtures, so it only fetches what is missing or old. */
export async function getStoredMatchStats(db: Db, fixtureIds: string[]): Promise<Map<string, StoredStatus>> {
  if (fixtureIds.length === 0) return new Map();
  const { rows } = await db.query(
    `select fixture_id, (stats is not null and version = $2) as has_report,
       head_to_head is not null as has_h2h, opponent_external_id is not null as has_opponent, updated_at
     from match_stats where fixture_id = any($1::uuid[])`,
    [fixtureIds, MATCH_REPORT_VERSION],
  );
  const parsed = z
    .array(
      z.object({
        fixture_id: z.string(),
        has_report: z.boolean(),
        has_h2h: z.boolean(),
        has_opponent: z.boolean(),
        updated_at: z.coerce.date(),
      }),
    )
    .parse(rows);
  return new Map(
    parsed.map((row) => [
      row.fixture_id,
      {
        hasReport: row.has_report,
        hasHeadToHead: row.has_h2h,
        hasOpponent: row.has_opponent,
        updatedAt: row.updated_at,
      },
    ]),
  );
}

/** Barça's report for every match of the season that has one, by fixture id. */
export async function getSeasonReports(db: Db, season: number): Promise<Map<string, MatchReport>> {
  const { rows } = await db.query(
    `select ms.fixture_id, ms.stats from match_stats ms
     join fixtures f on f.id = ms.fixture_id
     where f.season = $1 and ms.stats is not null and ms.version = $2`,
    [season, MATCH_REPORT_VERSION],
  );
  const parsed = z.array(z.object({ fixture_id: z.string(), stats: z.unknown() })).parse(rows);
  const result = new Map<string, MatchReport>();
  for (const row of parsed) {
    const report = MatchReportSchema.safeParse(row.stats);
    if (report.success) result.set(row.fixture_id, report.data);
    else console.error(`Match report for fixture ${row.fixture_id} has an unexpected shape`);
  }
  return result;
}

/** Past meetings and the opponent's provider id for one (upcoming) fixture. */
export async function getNextMatchFacts(
  db: Db,
  fixtureId: string,
): Promise<{ headToHead: HeadToHead | null; opponentExternalId: string | null }> {
  const { rows } = await db.query(
    `select head_to_head, opponent_external_id from match_stats where fixture_id = $1`,
    [fixtureId],
  );
  const row = z
    .array(z.object({ head_to_head: z.unknown(), opponent_external_id: z.string().nullable() }))
    .parse(rows)[0];
  if (!row) return { headToHead: null, opponentExternalId: null };
  const parsed = row.head_to_head === null ? null : HeadToHeadSchema.safeParse(row.head_to_head);
  if (parsed && !parsed.success) console.error(`Head-to-head for fixture ${fixtureId} has an unexpected shape`);
  return { headToHead: parsed?.success ? parsed.data : null, opponentExternalId: row.opponent_external_id };
}

/** Which scouted matches are already stored in the current report version. */
export async function getStoredScoutedIds(db: Db, externalIds: string[]): Promise<Set<string>> {
  if (externalIds.length === 0) return new Set();
  const { rows } = await db.query(
    `select external_id from scouting_matches where external_id = any($1::text[]) and version = $2`,
    [externalIds, MATCH_REPORT_VERSION],
  );
  return new Set(z.array(z.object({ external_id: z.string() })).parse(rows).map((row) => row.external_id));
}

const ScoutedRowSchema = z.object({
  external_id: z.string(),
  team_external_id: z.string(),
  kickoff_at: z.coerce.date(),
  is_home: z.boolean(),
  opponent_name: z.string(),
  goals_for: z.number(),
  goals_against: z.number(),
  competition: z.string(),
  report: z.unknown(),
});

/** A team's latest scouted matches, newest first. */
export async function getScoutedMatches(db: Db, teamExternalId: string, limit: number): Promise<ScoutedMatch[]> {
  const { rows } = await db.query(
    `select external_id, team_external_id, kickoff_at, is_home, opponent_name, goals_for,
       goals_against, competition, report
     from scouting_matches where team_external_id = $1 and version = $2
     order by kickoff_at desc limit $3`,
    [teamExternalId, MATCH_REPORT_VERSION, limit],
  );
  return z
    .array(ScoutedRowSchema)
    .parse(rows)
    .flatMap((row) => {
      const report = MatchReportSchema.safeParse(row.report);
      if (!report.success) {
        console.error(`Scouted match ${row.external_id} has an unexpected shape`);
        return [];
      }
      return [
        {
          externalId: row.external_id,
          teamExternalId: row.team_external_id,
          kickoffAt: row.kickoff_at,
          isHome: row.is_home,
          opponentName: row.opponent_name,
          goalsFor: row.goals_for,
          goalsAgainst: row.goals_against,
          competition: row.competition,
          report: report.data,
        },
      ];
    });
}

const CrestRowSchema = z.object({ name: z.string(), short_name: z.string().nullable(), logo_url: z.string() });

/**
 * Every club we hold a crest for, under its full and short names, so the Insights page can put a
 * crest beside a club FotMob names (the next opponent's recent opponents, for one).
 */
export async function getTeamCrests(db: Db): Promise<{ name: string; logoUrl: string }[]> {
  const { rows } = await db.query(`select name, short_name, logo_url from teams where logo_url is not null`);
  return z
    .array(CrestRowSchema)
    .parse(rows)
    .flatMap((row) => [
      { name: row.name, logoUrl: row.logo_url },
      ...(row.short_name && row.short_name !== row.name ? [{ name: row.short_name, logoUrl: row.logo_url }] : []),
    ]);
}
