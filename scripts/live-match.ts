// Entry point for `npm run live`: follows Barça's match from an hour before kick-off to the final
// whistle, saving the score every couple of minutes and sending the match alerts as they come due.
// Ends at once, with no request, when no match is near. The database's timer starts it.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getRoomSaveTimes } from "@/server/db/queries/match-room";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runLiveMatch } from "@/server/live/run-live-match";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";
import { runAlerts } from "@/server/push/send-alerts";
import { createSenderFromEnv } from "@/server/push/sender-from-env";

async function main(): Promise<void> {
  // The timer starts this every few minutes on match day: without a key, say so once per run rather
  // than sending a failure email each time.
  if (!process.env.HIGHLIGHTLY_KEY) {
    return console.warn("::warning::HIGHLIGHTLY_KEY is not set, so there are no live scores.");
  }
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const provider = createHighlightlyProvider();
  const send = createSenderFromEnv();
  if (!send) console.warn("No alert keys: scores are saved, but no alerts are sent.");
  const scope = getCurrentTeamScope();
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const result = await runLiveMatch({
      database,
      provider,
      scope,
      now: () => new Date(),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sendAlerts: async () => {
        if (!send) return;
        const now = new Date();
        const matches = await getSeasonMatches(database, scope, now);
        const lineupsOut = new Set((await getRoomSaveTimes(database, provider.name)).keys());
        const summary = await runAlerts({ db: database, matches, send, now, lineupsOut });
        if (summary.due > 0) console.log(JSON.stringify({ at: now.toISOString(), alerts: summary }));
      },
    });
    console.log(JSON.stringify({ ...result, requestsLeft: provider.requestsLeft() }, null, 2));
    if (result.status === "failed") process.exitCode = 1;
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
