import type { HeadToHead, MatchStats } from "@/domain/match-stats";
import type { Db } from "../client";

/**
 * Saves what one fetch found for a fixture. A section that came back null keeps the copy already
 * stored, so a refresh that cannot read FotMob's numbers never wipes good ones.
 */
export async function saveMatchStats(
  db: Db,
  row: {
    fixtureId: string;
    provider: string;
    externalId: string;
    stats: MatchStats | null;
    headToHead: HeadToHead | null;
  },
): Promise<void> {
  await db.query(
    `insert into match_stats (fixture_id, provider, external_id, stats, head_to_head, updated_at)
     values ($1, $2, $3, $4::jsonb, $5::jsonb, now())
     on conflict (fixture_id) do update set
       provider = excluded.provider,
       external_id = excluded.external_id,
       stats = coalesce(excluded.stats, match_stats.stats),
       head_to_head = coalesce(excluded.head_to_head, match_stats.head_to_head),
       updated_at = excluded.updated_at`,
    [
      row.fixtureId,
      row.provider,
      row.externalId,
      row.stats === null ? null : JSON.stringify(row.stats),
      row.headToHead === null ? null : JSON.stringify(row.headToHead),
    ],
  );
}
