import {
  TABLE_REFRESH_EVERY_MINUTES,
  TABLE_REFRESH_FROM_HOURS,
  TABLE_REFRESH_UNTIL_HOURS,
} from "@/config/football";
import { getLastIngestRunAt } from "@/server/db/queries/ingest-runs";
import { getTableRefreshState } from "@/server/db/queries/league-table";
import type { TeamScope } from "@/server/db/queries/home";
import { runIngest, type IngestDeps, type IngestResult } from "./runner";

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

export type TableRefreshState = {
  /** Barça's latest league kickoff at least TABLE_REFRESH_FROM_HOURS ago. */
  lastKickoffAt: Date | null;
  /** League matches Barça should have played by then. */
  expectedPlayed: number;
  /** League matches the stored table says Barça has played. */
  tablePlayed: number | null;
  lastRunAt: Date | null;
};

export type RefreshDecision = { refresh: true } | { refresh: false; reason: string };

/**
 * Whether to fetch the table now: Barça played a league match a little while ago, the table does
 * not count it yet, and no ingest ran in the last half hour. Once the provider has the result, the
 * counts match and this stops on its own; if the provider is slow, it tries again every half hour
 * until TABLE_REFRESH_UNTIL_HOURS, after which the nightly ingest takes over.
 */
export function shouldRefreshTable(state: TableRefreshState, now: Date): RefreshDecision {
  if (!state.lastKickoffAt) return { refresh: false, reason: "no league match played yet" };
  const hoursSince = (now.getTime() - state.lastKickoffAt.getTime()) / HOUR_MS;
  if (hoursSince > TABLE_REFRESH_UNTIL_HOURS) {
    return { refresh: false, reason: "no Barça league match in the last few hours" };
  }
  if (state.tablePlayed !== null && state.tablePlayed >= state.expectedPlayed) {
    return { refresh: false, reason: "the table already counts the latest match" };
  }
  if (state.lastRunAt && now.getTime() - state.lastRunAt.getTime() < TABLE_REFRESH_EVERY_MINUTES * MINUTE_MS) {
    return { refresh: false, reason: "an ingest ran in the last half hour" };
  }
  return { refresh: true };
}

export type AfterMatchResult =
  | { status: "skipped"; reason: string }
  | ({ status: IngestResult["status"] } & IngestResult);

/** Checks the database (no API calls), and only runs the given jobs when the table is behind. */
export async function runAfterMatch(
  deps: IngestDeps & { scope: TeamScope; providerName: string; now?: Date },
): Promise<AfterMatchResult> {
  const now = deps.now ?? new Date();
  const before = new Date(now.getTime() - TABLE_REFRESH_FROM_HOURS * HOUR_MS);
  const [table, lastRunAt] = await Promise.all([
    getTableRefreshState(deps.database, deps.scope, before),
    getLastIngestRunAt(deps.database, deps.providerName),
  ]);
  const decision = shouldRefreshTable({ ...table, lastRunAt }, now);
  if (!decision.refresh) return { status: "skipped", reason: decision.reason };
  return runIngest(deps);
}
