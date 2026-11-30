import { z } from "zod";
import type { HeadToHead, MatchStats, SideStats } from "@/domain/match-stats";
import type { Db } from "../client";

// The stored JSON is checked on the way out too, so a row written by an older version of the
// import can never reach the page in a shape it does not expect.

const n = z.number().nullable();

const SideStatsSchema = z.object({
  possession: n,
  xg: n,
  xgOpenPlay: n,
  xgSetPlay: n,
  shots: n,
  shotsOnTarget: n,
  bigChances: n,
  bigChancesMissed: n,
  passes: n,
  accuratePasses: n,
  oppositionHalfPasses: n,
  touchesInOppositionBox: n,
  corners: n,
  tackles: n,
  interceptions: n,
  keeperSaves: n,
  duelsWon: n,
  fouls: n,
}) satisfies z.ZodType<SideStats>;

const MatchStatsSchema = z.object({
  barcaFormation: z.string().nullable(),
  opponentFormation: z.string().nullable(),
  barca: SideStatsSchema,
  opponent: SideStatsSchema,
  goals: z
    .array(
      z.object({ minute: z.number(), addedMinute: z.number().nullable(), forBarca: z.boolean() }),
    )
    .nullable(),
}) satisfies z.ZodType<MatchStats>;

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

/** What the import already has for these fixtures, so it only fetches what is missing or fresh. */
export async function getStoredMatchStats(
  db: Db,
  fixtureIds: string[],
): Promise<Map<string, { hasStats: boolean; hasHeadToHead: boolean; updatedAt: Date }>> {
  if (fixtureIds.length === 0) return new Map();
  const { rows } = await db.query(
    `select fixture_id, stats is not null as has_stats, head_to_head is not null as has_h2h,
       updated_at
     from match_stats where fixture_id = any($1::uuid[])`,
    [fixtureIds],
  );
  const parsed = z
    .array(
      z.object({
        fixture_id: z.string(),
        has_stats: z.boolean(),
        has_h2h: z.boolean(),
        updated_at: z.coerce.date(),
      }),
    )
    .parse(rows);
  return new Map(
    parsed.map((row) => [
      row.fixture_id,
      { hasStats: row.has_stats, hasHeadToHead: row.has_h2h, updatedAt: row.updated_at },
    ]),
  );
}

/** Team numbers for every match of the season that has them, by fixture id. */
export async function getSeasonMatchStats(
  db: Db,
  season: number,
): Promise<Map<string, MatchStats>> {
  const { rows } = await db.query(
    `select ms.fixture_id, ms.stats from match_stats ms
     join fixtures f on f.id = ms.fixture_id
     where f.season = $1 and ms.stats is not null`,
    [season],
  );
  const parsed = z.array(z.object({ fixture_id: z.string(), stats: z.unknown() })).parse(rows);
  const result = new Map<string, MatchStats>();
  for (const row of parsed) {
    const stats = MatchStatsSchema.safeParse(row.stats);
    if (stats.success) result.set(row.fixture_id, stats.data);
    else console.error(`Match stats for fixture ${row.fixture_id} have an unexpected shape`);
  }
  return result;
}

/** Past meetings stored for one (upcoming) fixture, or null when there are none. */
export async function getHeadToHead(db: Db, fixtureId: string): Promise<HeadToHead | null> {
  const { rows } = await db.query(
    `select head_to_head from match_stats where fixture_id = $1 and head_to_head is not null`,
    [fixtureId],
  );
  const row = z.array(z.object({ head_to_head: z.unknown() })).parse(rows)[0];
  if (!row) return null;
  const parsed = HeadToHeadSchema.safeParse(row.head_to_head);
  if (!parsed.success) {
    console.error(`Head-to-head for fixture ${fixtureId} has an unexpected shape`);
    return null;
  }
  return parsed.data;
}
