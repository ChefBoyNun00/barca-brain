// Entry point for `npm run news-alerts`: tells subscribers about a big new story, right after the
// hourly news job. Does nothing until the alert keys are set.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { runNewsAlerts } from "@/server/push/news-alerts";
import { createSenderFromEnv } from "@/server/push/sender-from-env";

async function main(): Promise<void> {
  const send = createSenderFromEnv();
  if (!send) return console.warn("No alert keys: no news alerts are sent.");
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    console.log(JSON.stringify(await runNewsAlerts({ db: database, send, now: new Date() })));
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
