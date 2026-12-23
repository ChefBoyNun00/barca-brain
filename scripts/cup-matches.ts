// Entry point for `npm run cup-matches`, once a night: the Copa del Rey and Super Cup matches the
// main source does not carry, with their dates and results. Always two requests to Highlightly, so
// it is kept apart from `match-details`, which runs every hour and is free when nothing is missing.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { syncCups } from "@/server/live/sync-cups";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";

async function main(): Promise<void> {
  // The nightly ingest must not turn red over an optional source: say it, and leave the rest alone.
  if (!process.env.HIGHLIGHTLY_KEY) {
    return console.warn("::warning::HIGHLIGHTLY_KEY is not set, so cup matches were not updated.");
  }
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const provider = createHighlightlyProvider();
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const scope = getCurrentTeamScope();
    const listed = await provider.listBarcaMatches(scope.season);
    const result = await syncCups({ database, provider: provider.name, scope, listed });
    console.log(JSON.stringify({ ...result, requestsLeft: provider.requestsLeft() }, null, 2));
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
