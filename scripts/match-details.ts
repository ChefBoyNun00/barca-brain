// Entry point for `npm run match-details`, once a night: the cup matches the main source does not
// carry (new ones, dates and results), then lineups, events, match numbers and player ratings for
// played matches. From Highlightly: two requests, plus three for each match still missing its details.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { syncCups } from "@/server/live/sync-cups";
import { runMatchDetails } from "@/server/match-room/run-match-details";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";

async function main(): Promise<void> {
  // The nightly ingest must not turn red over an optional source: say it, and leave the rest alone.
  if (!process.env.HIGHLIGHTLY_KEY) {
    return console.warn("::warning::HIGHLIGHTLY_KEY is not set, so cup matches and match details were not updated.");
  }
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const provider = createHighlightlyProvider();
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const scope = getCurrentTeamScope();
    const listed = await provider.listBarcaMatches(scope.season);
    const cups = await syncCups({ database, provider: provider.name, scope, listed });
    const result = await runMatchDetails({ database, provider, scope, listed });
    console.log(JSON.stringify({ cups, details: result }, null, 2));
    if (result.status === "failed") process.exitCode = 1;
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
