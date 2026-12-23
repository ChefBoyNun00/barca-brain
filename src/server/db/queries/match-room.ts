import { z } from "zod";
import type { MatchRoom, MatchRoomDetails } from "@/domain/match-room";
import type { Db } from "../client";

// The stored JSON is checked on the way out too, so a row written by an older version of the
// job can never reach the page in a shape it does not expect.

const ExpectedReturnSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("duration"),
    unit: z.enum(["days", "weeks", "months"]),
    min: z.number(),
    max: z.number(),
  }),
  z.object({
    kind: z.literal("period"),
    part: z.enum(["early", "mid", "late"]),
    month: z.number().int().min(1).max(12),
    year: z.number().int(),
  }),
  z.object({ kind: z.literal("doubtful") }),
  z.object({ kind: z.literal("unknown"), text: z.string().nullable() }),
]);

const LineupPlayerSchema = z.object({
  name: z.string(),
  shirtNumber: z.number().nullable(),
  isCaptain: z.boolean(),
  rating: z.number().nullable(),
  pitch: z.object({ x: z.number(), y: z.number() }).nullable(),
  subbedOnAt: z.number().nullable(),
  subbedOffAt: z.number().nullable(),
});

const SideStatsSchema = z.object({
  possession: z.number().nullable(),
  xg: z.number().nullable(),
  shots: z.number().nullable(),
  shotsOnTarget: z.number().nullable(),
  bigChances: z.number().nullable(),
});

const TeamSheetSchema = z.object({
  formation: z.string().nullable(),
  coach: z.string().nullable(),
  starters: z.array(LineupPlayerSchema),
  bench: z.array(LineupPlayerSchema),
  absences: z.array(
    z.object({
      name: z.string(),
      reason: z.enum(["injury", "suspension", "other"]),
      expectedReturn: ExpectedReturnSchema,
    }),
  ).nullable(),
});

const DetailsSchema = z.object({
  barca: TeamSheetSchema.nullable(),
  opponent: TeamSheetSchema.nullable(),
  // Rooms saved before this was recorded have no lineupKind: read as "not said".
  lineupKind: z
    .enum(["predicted", "confirmed"])
    .nullish()
    .transform((kind) => kind ?? null),
  events: z
    .array(
      z.object({
        kind: z.enum(["goal", "penalty-goal", "own-goal", "yellow", "red", "missed-penalty"]),
        minute: z.number(),
        addedMinute: z.number().nullable(),
        player: z.string(),
        forBarca: z.boolean(),
      }),
    )
    .nullable(),
  playerOfTheMatch: z
    .object({ name: z.string(), rating: z.number().nullable(), forBarca: z.boolean() })
    .nullable(),
  stadium: z.string().nullable(),
  referee: z.string().nullable(),
  // Rooms saved before match numbers were recorded have none.
  stats: z
    .object({ barca: SideStatsSchema, opponent: SideStatsSchema })
    .nullish()
    .transform((stats) => stats ?? null),
}) satisfies z.ZodType<MatchRoomDetails>;

const RowSchema = z.object({ provider: z.string(), details: z.unknown(), updated_at: z.coerce.date() });

export const parseRoomDetails = (value: unknown) => DetailsSchema.safeParse(value);

/** The room for one fixture, or null when there is none yet or it cannot be read. */
export async function getMatchRoom(db: Db, fixtureId: string): Promise<MatchRoom | null> {
  const { rows } = await db.query(
    `select provider, details, updated_at from match_rooms where fixture_id = $1`,
    [fixtureId],
  );
  const row = z.array(RowSchema).parse(rows)[0];
  if (!row) return null;
  const details = parseRoomDetails(row.details);
  if (!details.success) {
    console.error(`Match room for fixture ${fixtureId} has an unexpected shape`);
    return null;
  }
  return { ...details.data, source: row.provider, updatedAt: row.updated_at };
}

/** When each fixture's room was last saved from this provider, by fixture id. */
export async function getRoomSaveTimes(db: Db, provider: string): Promise<Map<string, Date>> {
  const { rows } = await db.query(`select fixture_id, updated_at from match_rooms where provider = $1`, [provider]);
  return new Map(
    z
      .array(z.object({ fixture_id: z.string(), updated_at: z.coerce.date() }))
      .parse(rows)
      .map((row) => [row.fixture_id, row.updated_at]),
  );
}

/**
 * The latest rooms from this provider that hold a played match's numbers, by fixture id. Each was
 * saved after its match was over (the job only stores numbers then), so nothing here is half-time
 * data. A room that cannot be read is left out, like in getMatchRoom.
 */
export async function getPlayedRooms(
  db: Db,
  provider: string,
  fixtureIds: string[],
  limit: number,
): Promise<Map<string, MatchRoom>> {
  if (fixtureIds.length === 0) return new Map();
  const { rows } = await db.query(
    `select r.fixture_id, r.provider, r.details, r.updated_at
     from match_rooms r
     join fixtures f on f.id = r.fixture_id
     where r.provider = $1
       and r.fixture_id = any($2::uuid[])
       and jsonb_typeof(r.details->'stats') = 'object'
     order by f.kickoff_at desc
     limit $3`,
    [provider, fixtureIds, limit],
  );
  const out = new Map<string, MatchRoom>();
  for (const row of z.array(RowSchema.extend({ fixture_id: z.string() })).parse(rows)) {
    const details = DetailsSchema.safeParse(row.details);
    if (details.success) out.set(row.fixture_id, { ...details.data, source: row.provider, updatedAt: row.updated_at });
    else console.error(`Match room for fixture ${row.fixture_id} has an unexpected shape`);
  }
  return out;
}
