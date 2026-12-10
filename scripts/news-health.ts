// Entry point for `npm run news-health`: fails when the news has gone stale, so GitHub emails Daniel.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { NEWS_MAX_AGE_DAYS, NEWS_STALE_AFTER_HOURS } from "@/config/news";
import { createDatabase } from "@/server/db/client";
import { getNewsFreshness } from "@/server/db/queries/news";
import { newsProblems } from "@/server/news/health";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const freshness = await getNewsFreshness(database, NEWS_MAX_AGE_DAYS);
    const problems = newsProblems(freshness, new Date(), NEWS_STALE_AFTER_HOURS);
    console.log(JSON.stringify(freshness, null, 2));
    if (problems.length === 0) {
      console.log("The news is fresh.");
      return;
    }
    for (const problem of problems) console.error(problem);
    process.exitCode = 1;
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
