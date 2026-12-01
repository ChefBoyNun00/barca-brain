// Entry point for `npm run match-stats`: team numbers (possession, xG, shots…) for Barça's played
// matches and the head-to-head for the next one, from FotMob. Feeds the Insights page.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runMatchStats } from "@/server/match-stats/run-match-stats";
import { createFotmobStatsProvider } from "@/server/providers/fotmob/stats-provider";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const result = await runMatchStats({
      database,
      provider: createFotmobStatsProvider(),
      scope: getCurrentTeamScope(),
    });
    console.log(JSON.stringify(result, null, 2));
    if (result.status === "failed") process.exitCode = 1;
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
