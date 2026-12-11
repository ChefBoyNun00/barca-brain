// Entry point for `npm run previews`: Claude's preview of each of Barça's next matches, written from
// the numbers on the Insights page, in English and Hebrew. Run after the daily ingest.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { createClaudeClient } from "@/server/ai/client";
import { createPreviewAi } from "@/server/ai/preview-ai";
import { createDatabase } from "@/server/db/client";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { runPreviews } from "@/server/previews/run-previews";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST", "ANTHROPIC_API_KEY"]);
  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const result = await runPreviews({
      database,
      ai: createPreviewAi(createClaudeClient()),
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
