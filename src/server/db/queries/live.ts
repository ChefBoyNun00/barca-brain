import { z } from "zod";
import type { FetchedLiveMatch } from "@/domain/live";
import type { MatchRoom } from "@/domain/match-room";
import type { Db } from "../client";
import { parseRoomDetails } from "./match-room";

/** Replaces the live reading of a match as a whole. */
export async function saveLiveMatch(
  db: Db,
  row: { fixtureId: string; provider: string; externalId: string; live: FetchedLiveMatch; at: Date },
): Promise<void> {
  const { live } = row;
  await db.query(
    `insert into live_matches
       (fixture_id, provider, external_id, phase, minute, home_goals, away_goals, last_goal, details, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10)
     on conflict (fixture_id) do update set
       provider = excluded.provider, external_id = excluded.external_id, phase = excluded.phase,
       minute = excluded.minute, home_goals = excluded.home_goals, away_goals = excluded.away_goals,
       last_goal = excluded.last_goal, details = excluded.details, updated_at = excluded.updated_at`,
    [
      row.fixtureId,
      row.provider,
      row.externalId,
      live.phase,
      live.minute,
      live.homeGoals,
      live.awayGoals,
      live.lastGoal === null ? null : JSON.stringify(live.lastGoal),
      JSON.stringify(live.details),
      row.at,
    ],
  );
}

/** Events, numbers and team sheets of a match being played. Null when nothing readable is stored. */
export async function getLiveRoom(db: Db, fixtureId: string): Promise<MatchRoom | null> {
  const { rows } = await db.query(
    `select provider, details, updated_at from live_matches where fixture_id = $1`,
    [fixtureId],
  );
  const row = z
    .array(z.object({ provider: z.string(), details: z.unknown(), updated_at: z.coerce.date() }))
    .parse(rows)[0];
  if (!row) return null;
  const details = parseRoomDetails(row.details);
  return details.success ? { ...details.data, source: row.provider, updatedAt: row.updated_at } : null;
}

/** When the live feed last wrote anything, so an open page knows whether to redraw. */
export async function getLiveVersion(db: Db): Promise<Date | null> {
  const { rows } = await db.query(`select max(updated_at) as at from live_matches`);
  return z.array(z.object({ at: z.coerce.date().nullable() })).parse(rows)[0]?.at ?? null;
}

/** The provider's id for one of our fixtures, once the nightly job has linked them. */
export async function getFixtureExternalId(db: Db, provider: string, fixtureId: string): Promise<string | null> {
  const { rows } = await db.query(
    `select external_id from external_ids
     where entity_type = 'fixture' and provider = $1 and internal_id = $2 limit 1`,
    [provider, fixtureId],
  );
  return z.array(z.object({ external_id: z.string() })).parse(rows)[0]?.external_id ?? null;
}

/** Records that a provider's id is one of our rows. An id already linked is left as it is. */
export async function linkExternalId(
  db: Db,
  link: { entityType: "team" | "fixture" | "competition"; provider: string; externalId: string; internalId: string },
): Promise<void> {
  await db.query(
    `insert into external_ids (entity_type, provider, external_id, internal_id)
     values ($1, $2, $3, $4) on conflict do nothing`,
    [link.entityType, link.provider, link.externalId, link.internalId],
  );
}

/** Gives a club its badge if it has none. One we already hold is never replaced. */
export async function fillTeamCrest(db: Db, teamId: string, logoUrl: string): Promise<void> {
  await db.query(`update teams set logo_url = $2 where id = $1 and logo_url is null`, [teamId, logoUrl]);
}

export async function findCompetitionByName(db: Db, name: string): Promise<string | null> {
  const { rows } = await db.query(`select id from competitions where name = $1 limit 1`, [name]);
  return z.array(z.object({ id: z.string() })).parse(rows)[0]?.id ?? null;
}

/** A cup match the main source does not carry. A saved result is only ever replaced by another. */
export async function updateCupFixture(
  db: Db,
  fixtureId: string,
  cup: {
    round: string | null;
    kickoffAt: Date;
    status: "scheduled" | "finished" | "postponed";
    homeGoals: number | null;
    awayGoals: number | null;
  },
): Promise<void> {
  await db.query(
    `update fixtures set round = coalesce($2, round), kickoff_at = $3, status = $4,
       home_goals = $5, away_goals = $6
     where id = $1 and (status <> 'finished' or $4 = 'finished')`,
    [fixtureId, cup.round, cup.kickoffAt, cup.status, cup.homeGoals, cup.awayGoals],
  );
}
