// Entry point for `npm run after-match`: after a Barça league match, refreshes the result and the
// league table, so the site does not wait for the nightly ingest. Most runs only check the
// database and stop; see shouldRefreshTable for when it actually calls the football API.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { CURRENT_SEASON, INGEST_TARGETS } from "@/config/football";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runAfterMatch } from "@/server/ingest/after-match";
import { AFTER_MATCH_JOBS } from "@/server/ingest/jobs";
import { getFootballProvider } from "@/server/providers/registry";
import { createWikimediaPhotoProvider } from "@/server/providers/wikimedia/provider";

async function main(): Promise<void> {
  const { FOOTBALL_PROVIDER, DATABASE_URL_INGEST, DAILY_REQUEST_BUDGET } = getEnvVars([
    "FOOTBALL_PROVIDER",
    "DATABASE_URL_INGEST",
    "DAILY_REQUEST_BUDGET",
  ]);
  const target = INGEST_TARGETS[FOOTBALL_PROVIDER];
  if (!target) throw new Error(`No ingest target configured for ${FOOTBALL_PROVIDER}`);

  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const result = await runAfterMatch({
      database,
      createProvider: (hooks) => getFootballProvider(FOOTBALL_PROVIDER, hooks),
      photos: createWikimediaPhotoProvider(),
      jobs: AFTER_MATCH_JOBS,
      target,
      season: CURRENT_SEASON,
      dailyRequestBudget: DAILY_REQUEST_BUDGET,
      scope: getCurrentTeamScope(),
      providerName: FOOTBALL_PROVIDER,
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
