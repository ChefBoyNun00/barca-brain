// Claude writes the Insights page's match previews, in English from the numbers, then in Hebrew
// through the same story translator (and its checks) the news already uses.

import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { PREVIEW_MAX_OUTPUT_TOKENS, PREVIEW_MODEL } from "@/config/ai";
import type { PreviewText } from "@/domain/brain";
import type { PreviewBrief } from "@/features/insights/brain/brief";
import { createNewsAi } from "./news-ai";
import { WRITE_PREVIEW_PROMPT } from "./prompts/preview.v1";

// Named slots, not lists: the output format then holds Claude to exactly three of each
// (asked for three in a list, it sometimes wrote four).
const PreviewSchema = z.object({
  headline: z.string(),
  standfirst: z.string(),
  body: z.object({ opponent: z.string(), barcaEdge: z.string(), barcaRisk: z.string() }),
  keyFacts: z.object({ first: z.string(), second: z.string(), third: z.string() }),
});

export type PreviewAi = {
  write(brief: PreviewBrief): Promise<PreviewText>;
  toHebrew(preview: PreviewText): Promise<PreviewText>;
};

export function createPreviewAi(client: Anthropic): PreviewAi {
  const news = createNewsAi(client);
  return {
    async write(brief) {
      const response = await client.messages.parse({
        model: PREVIEW_MODEL,
        max_tokens: PREVIEW_MAX_OUTPUT_TOKENS,
        system: WRITE_PREVIEW_PROMPT,
        output_config: { effort: "medium", format: zodOutputFormat(PreviewSchema) },
        messages: [{ role: "user", content: JSON.stringify(brief) }],
      });
      const parsed = response.parsed_output;
      if (parsed === null) throw new Error(`Claude returned no usable preview (${response.stop_reason})`);
      return {
        headline: parsed.headline,
        standfirst: parsed.standfirst,
        body: [parsed.body.opponent, parsed.body.barcaEdge, parsed.body.barcaRisk],
        keyFacts: [parsed.keyFacts.first, parsed.keyFacts.second, parsed.keyFacts.third],
      };
    },

    async toHebrew(preview) {
      // A preview has the same parts as a news story, less its quotes, so it goes through the
      // story translator with its Hebrew rules and checks (other alphabets, glued "את", lost paragraphs).
      const hebrew = await news.storyToHebrew({ ...preview, quotes: [], whatsNext: null });
      if (hebrew.keyFacts.length !== preview.keyFacts.length) {
        throw new Error(`Hebrew preview has ${hebrew.keyFacts.length} key facts, English has ${preview.keyFacts.length}`);
      }
      return { headline: hebrew.headline, standfirst: hebrew.standfirst, body: hebrew.body, keyFacts: hebrew.keyFacts };
    },
  };
}
