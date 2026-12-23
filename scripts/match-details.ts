// Entry point for `npm run match-details`: lineups, events, match numbers and player ratings for
// Barça's matches, from Highlightly. Costs no request when every match already has its details.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runMatchDetails } from "@/server/match-room/run-match-details";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const provider = createHighlightlyProvider();
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const result = await runMatchDetails({ database, provider, scope: getCurrentTeamScope() });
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
