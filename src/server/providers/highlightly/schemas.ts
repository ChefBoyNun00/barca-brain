import { z } from "zod";

// Only the fields we read. Anything else in a reply is ignored.

const TeamRefSchema = z.object({ id: z.number(), name: z.string() });
/** The season list also carries each club's badge. A broken one is no badge, never a failed list. */
const ListedTeamSchema = TeamRefSchema.extend({ logo: z.url({ protocol: /^https$/ }).nullish().catch(null) });

export const MatchListSchema = z.object({
  data: z.array(
    z.object({
      id: z.number(),
      date: z.coerce.date(),
      homeTeam: ListedTeamSchema,
      awayTeam: ListedTeamSchema,
      round: z.string().nullish(),
      league: z.object({ id: z.number(), name: z.string() }).nullish(),
      state: z.object({
        description: z.string(),
        score: z.object({ current: z.string().nullish() }).nullish(),
      }),
    }),
  ),
});

const EventSchema = z.object({
  team: TeamRefSchema,
  /** "67", or "90+4" in stoppage time. */
  time: z.string(),
  type: z.string(),
  player: z.string().nullish(),
  playerId: z.number().nullish(),
  /** Substitutions: who came on. `player` is who went off. */
  substituted: z.string().nullish(),
});
export type RawEvent = z.infer<typeof EventSchema>;

export const MatchDetailSchema = z
  .array(
    z.object({
      homeTeam: TeamRefSchema,
      awayTeam: TeamRefSchema,
      state: z.object({
        description: z.string(),
        /** The minute being played. */
        clock: z.number().nullish(),
        score: z.object({ current: z.string().nullable() }),
      }),
      events: z.array(EventSchema).nullish(),
      statistics: z
        .array(
          z.object({
            team: TeamRefSchema,
            statistics: z.array(z.object({ displayName: z.string(), value: z.number().nullable() })),
          }),
        )
        .nullish(),
      venue: z.object({ name: z.string().nullish() }).nullish(),
      referee: z.object({ name: z.string().nullish() }).nullish(),
    }),
  )
  .length(1);
export type RawMatchDetail = z.infer<typeof MatchDetailSchema>[number];

/** Youth players can come without an id. */
const LineupPlayerSchema = z.object({ id: z.number().nullable(), name: z.string(), number: z.number().nullish() });
export type RawLineupPlayer = z.infer<typeof LineupPlayerSchema>;

const LineupSideSchema = z.object({
  id: z.number(),
  formation: z.string().nullish(),
  /** One row per line of the team, keeper first, each from the team's left to its right. */
  initialLineup: z.array(z.array(LineupPlayerSchema)),
  substitutes: z.array(LineupPlayerSchema),
});
export type RawLineupSide = z.infer<typeof LineupSideSchema>;
export const LineupsSchema = z.object({ homeTeam: LineupSideSchema, awayTeam: LineupSideSchema });

const BoxPlayerSchema = z.object({
  id: z.number(),
  name: z.string(),
  fullName: z.string().nullish(),
  position: z.string().nullish(),
  shirtNumber: z.number().nullish(),
  isCaptain: z.boolean().nullish(),
  isSubstitute: z.boolean(),
  matchRating: z.union([z.string(), z.number()]).nullish(),
});
export type RawBoxPlayer = z.infer<typeof BoxPlayerSchema>;
export const BoxScoreSchema = z.array(z.object({ team: TeamRefSchema, players: z.array(BoxPlayerSchema) }));
export type RawBoxScore = z.infer<typeof BoxScoreSchema>;
