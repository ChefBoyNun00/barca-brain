import { z } from "zod";

// Only the fields the match-stats import reads. FotMob sends far more, and zod drops the rest.

/** Every match of Barça's season, played and to come, from the team page. */
export const TeamFixturesSchema = z.object({
  fixtures: z.object({
    allFixtures: z.object({
      fixtures: z.array(
        z.object({
          id: z.number(),
          home: z.object({ id: z.number() }),
          away: z.object({ id: z.number() }),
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
    .array(
      z.object({
        key: z.string().nullish(),
        stats: z.array(StatValueSchema).nullish(),
      }),
    )
    .nullish(),
});

/** content.stats: the whole-match period only. */
export const StatsSectionSchema = z.object({
  Periods: z.object({
    All: z.object({ stats: z.array(StatGroupSchema) }),
  }),
});

/** content.h2h: past and future meetings of the two teams. Team ids arrive as strings here. */
export const HeadToHeadSchema = z.object({
  matches: z.array(
    z.object({
      time: z.object({ utcTime: z.string() }).nullish(),
      league: z.object({ name: z.string().nullish() }).nullish(),
      home: z.object({ id: z.union([z.string(), z.number()]) }),
      away: z.object({ id: z.union([z.string(), z.number()]) }),
      status: z.object({
        utcTime: z.string().nullish(),
        finished: z.boolean().nullish(),
        cancelled: z.boolean().nullish(),
        scoreStr: z.string().nullish(),
      }),
    }),
  ),
});

/** The sections this import reads that the Matchday Room's schema leaves out. */
export const MatchExtrasSchema = z.object({
  content: z.object({
    stats: z.unknown().optional(),
    h2h: z.unknown().optional(),
  }),
});

export type RawStatGroup = z.infer<typeof StatGroupSchema>;
export type RawHeadToHead = z.infer<typeof HeadToHeadSchema>;
