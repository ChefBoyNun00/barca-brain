// Entry point for `npm run notify`: sends the kick-off reminder and the full-time result to
// everyone who turned alerts on. Runs right after `after-match`, which has just refreshed the score.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runAlerts } from "@/server/push/send-alerts";
import { createWebPushSender } from "@/server/push/web-push-sender";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST, VAPID_PRIVATE_KEY, VAPID_SUBJECT, NEXT_PUBLIC_VAPID_PUBLIC_KEY } = getEnvVars([
    "DATABASE_URL_INGEST",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
    "NEXT_PUBLIC_VAPID_PUBLIC_KEY",
  ]);
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const matches = await getSeasonMatches(database, getCurrentTeamScope());
    const summary = await runAlerts({
      db: database,
      matches,
      send: createWebPushSender({ subject: VAPID_SUBJECT, publicKey: NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY }),
      now: new Date(),
    });
    console.log(JSON.stringify(summary));
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
