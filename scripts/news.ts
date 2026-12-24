// Entry point for `npm run news`: reads the Spanish press, translates it and stores it.
// With NEWS_TOPIC set (the "topic" box on the GitHub Run workflow button), it writes one story about
// those words. With no topic it picks the top story itself; NEWS_FULL=true does the old full pass.
import { INGEST_POOL_SIZE } from "@/config/database";
import { getEnvVars } from "@/config/env";
import { NEWS_FEEDS } from "@/config/news";
import { createClaudeClient, hasClaudeKey } from "@/server/ai/client";
import { createNewsAi } from "@/server/ai/news-ai";
import { createUsageMeter } from "@/server/ai/usage";
import { createDatabase } from "@/server/db/client";
import { runNews, runNewsPick, runNewsTopic } from "@/server/news/run-news";
import { createRssProvider } from "@/server/providers/rss/provider";

async function main(): Promise<void> {
  const { DATABASE_URL_INGEST } = getEnvVars(["DATABASE_URL_INGEST"]);
  const usage = createUsageMeter();
  const ai = hasClaudeKey() ? createNewsAi(createClaudeClient(), usage.add) : null;
  if (!ai) console.warn("No ANTHROPIC_API_KEY: storing headlines without translating them.");

  const database = createDatabase(DATABASE_URL_INGEST, INGEST_POOL_SIZE);
  try {
    const topic = process.env.NEWS_TOPIC?.trim();
    if (topic) {
      if (!ai) throw new Error("A story needs ANTHROPIC_API_KEY.");
      const result = await runNewsTopic(
        { db: database, provider: createRssProvider(), ai, feeds: NEWS_FEEDS },
        topic,
      );
      console.log(JSON.stringify(result, null, 2));
      if (result.matched === 0) console.log(`No recent article mentions all of: ${result.words.join(", ")}`);
      if (result.status === "failed") process.exitCode = 1;
      return;
    }
    if (process.env.NEWS_FULL !== "true") {
      if (!ai) throw new Error("A story needs ANTHROPIC_API_KEY.");
      const result = await runNewsPick({ db: database, provider: createRssProvider(), ai, feeds: NEWS_FEEDS });
      console.log(JSON.stringify(result, null, 2));
      if (result.storiesWritten === 0 && result.status !== "failed") console.log("Nothing new to write about yet.");
      if (result.status === "failed") process.exitCode = 1;
      return;
    }
    const result = await runNews({
      db: database,
      provider: createRssProvider(),
      ai,
      feeds: NEWS_FEEDS,
    });
    console.log(JSON.stringify(result, null, 2));
    if (result.status === "failed") process.exitCode = 1;
  } finally {
    if (ai) console.log(`Claude cost of this run: ${JSON.stringify(usage.summary())}`);
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
