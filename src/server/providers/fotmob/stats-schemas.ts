import { z } from "zod";

// Only the fields the match-report import reads. FotMob sends far more, and zod drops the rest.
// Every section is optional in the reply and checked on its own, so one odd section never costs
// the whole match.

const id = z.union([z.string(), z.number()]).transform(String);

/** Every match of a team's season, played and to come, from the team page. */
export const TeamFixturesSchema = z.object({
  fixtures: z.object({
    allFixtures: z.object({
      fixtures: z.array(
        z.object({
          id: z.number(),
          home: z.object({ id: z.number(), name: z.string().nullish(), score: z.number().nullish() }),
          away: z.object({ id: z.number(), name: z.string().nullish(), score: z.number().nullish() }),
          tournament: z.object({ name: z.string().nullish() }).nullish(),
          status: z.object({
            utcTime: z.string(),
            finished: z.boolean().nullish(),
            cancelled: z.boolean().nullish(),
          }),
        }),
      ),
    }),
  }),
});

/** Numbers arrive as 26, "1.32" or "185 (71%)". Titles carry [null, null]. */
const StatValueSchema = z.union([z.number(), z.string()]).nullish();

const StatGroupSchema = z.object({
  key: z.string().nullish(),
  stats: z
    .array(z.object({ key: z.string().nullish(), stats: z.array(StatValueSchema).nullish() }))
    .nullish(),
});

const PeriodSchema = z.object({ stats: z.array(StatGroupSchema) });

/** content.stats, by period. */
export const StatsSectionSchema = z.object({
  Periods: z.object({
    All: PeriodSchema,
    FirstHalf: PeriodSchema.nullish(),
    SecondHalf: PeriodSchema.nullish(),
  }),
});

/** The parts of every match details reply this import reads. */
export const ReportDetailsSchema = z.object({
  general: z.object({
    matchId: z.string(),
    homeTeam: z.object({ id: z.number() }),
    awayTeam: z.object({ id: z.number() }),
  }),
  content: z.object({
    stats: z.unknown().optional(),
    h2h: z.unknown().optional(),
    lineup: z.unknown().optional(),
    playerStats: z.unknown().optional(),
    shotmap: z.unknown().optional(),
    momentum: z.unknown().optional(),
    matchFacts: z.object({ events: z.unknown().optional() }).nullish(),
  }),
});

const SubstitutionEventSchema = z.object({
  time: z.number(),
  type: z.string(),
  reason: z.string().nullish(),
});

const LineupPlayerSchema = z.object({
  id: id,
  name: z.string(),
  verticalLayout: z.object({ x: z.number(), y: z.number() }).nullish(),
  performance: z
    .object({ substitutionEvents: z.array(SubstitutionEventSchema).nullish() })
    .nullish(),
});

const LineupSideSchema = z.object({
  id: z.number().nullish(),
  formation: z.string().nullish(),
  coach: z.object({ name: z.string() }).nullish(),
  starters: z.array(LineupPlayerSchema).nullish(),
  subs: z.array(LineupPlayerSchema).nullish(),
});

export const ReportLineupSchema = z.object({ homeTeam: LineupSideSchema, awayTeam: LineupSideSchema });

/** content.playerStats: one entry per player of both sides, by player id. */
const PlayerStatSchema = z.object({
  key: z.string().nullish(),
  stat: z.object({ value: z.number().nullish(), total: z.number().nullish() }).nullish(),
});

export const PlayerStatsSchema = z.record(
  z.string(),
  z.object({
    id: id,
    name: z.string(),
    teamId: z.number(),
    stats: z
      .array(z.object({ stats: z.record(z.string(), PlayerStatSchema).nullish() }))
      .nullish(),
  }),
);

export const ShotmapSchema = z.object({
  shots: z.array(
    z.object({
      eventType: z.string(),
      teamId: z.number(),
      playerName: z.string().nullish(),
      x: z.number(),
      y: z.number(),
      min: z.number().nullish(),
      expectedGoals: z.number().nullish(),
      shotType: z.string().nullish(),
      situation: z.string().nullish(),
      isBlocked: z.boolean().nullish(),
      isOwnGoal: z.boolean().nullish(),
    }),
  ),
});

export const MomentumSchema = z.object({
  main: z.object({ data: z.array(z.object({ minute: z.number(), value: z.number() })) }),
});

export const GoalEventsSchema = z.object({
  events: z.array(
    z.object({
      type: z.string(),
      time: z.number().nullish(),
      overloadTime: z.number().nullish(),
      isHome: z.boolean().nullish(),
      isPenaltyShootoutEvent: z.boolean().nullish(),
    }),
  ),
});

/** content.h2h: past and future meetings of the two teams. Team ids arrive as strings here. */
export const HeadToHeadSchema = z.object({
  matches: z.array(
    z.object({
      time: z.object({ utcTime: z.string() }).nullish(),
      league: z.object({ name: z.string().nullish() }).nullish(),
      home: z.object({ id: id }),
      away: z.object({ id: id }),
      status: z.object({
        utcTime: z.string().nullish(),
        finished: z.boolean().nullish(),
        cancelled: z.boolean().nullish(),
        scoreStr: z.string().nullish(),
      }),
    }),
  ),
});

/**
 * /api/data/passNetwork: each side's players with their average position, and its passes.
 * events rows: [playerId, period, ?, minute, x, y, completed, eventIndex].
 * passes rows: [eventIndex, receiverId or null, …].
 */
const NetworkSideSchema = z.object({
  id: z.number(),
  players: z.array(
    z.object({
      id: id,
      name: z.string(),
      aggAvgX: z.number().nullish(),
      aggAvgY: z.number().nullish(),
    }),
  ),
  passes: z.array(z.array(z.unknown())).nullish(),
  events: z.array(z.array(z.unknown())).nullish(),
});

export const PassNetworkSchema = z.object({ home: NetworkSideSchema, away: NetworkSideSchema });

export type RawStatGroup = z.infer<typeof StatGroupSchema>;
export type RawLineupSide = z.infer<typeof LineupSideSchema>;
export type RawPlayerStats = z.infer<typeof PlayerStatsSchema>;
export type RawNetworkSide = z.infer<typeof NetworkSideSchema>;
