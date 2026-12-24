import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { createNewsAi } from "@/server/ai/news-ai";
import { createUsageMeter } from "@/server/ai/usage";

const MILLION = 1_000_000;

/** A stand-in for Claude that says how many tokens each answer took. */
const clientUsing = (input_tokens: number, output_tokens: number, parsed_output: unknown) =>
  ({
    messages: {
      parse: async () => ({ parsed_output, stop_reason: "end_turn", usage: { input_tokens, output_tokens } }),
    },
  }) as unknown as Anthropic;

describe("what a news run costs", () => {
  it("adds up the tokens and dollars of each model", async () => {
    const meter = createUsageMeter();
    const ai = createNewsAi(clientUsing(MILLION, MILLION, { articles: [] }), meter.add);
    await ai.translate([], { squad: [], topics: [] });
    await ai.headlinesToHebrew([]);
    await ai.headlinesToHebrew([]);
    // Claude's prices on 24 Dec 2026, per million tokens: Haiku 5.5 $0.10 + $0.50, Sonnet 5.5 $2 + $10.
    expect(meter.summary()).toEqual({
      estimatedUsd: 24.6,
      models: {
        "claude-haiku-5-5": { calls: 1, inputTokens: MILLION, outputTokens: MILLION },
        "claude-sonnet-5-5": { calls: 2, inputTokens: 2 * MILLION, outputTokens: 2 * MILLION },
      },
    });
  });

  it("counts an answer that could not be used, because it is paid for too", async () => {
    const meter = createUsageMeter();
    const ai = createNewsAi(clientUsing(100, 50, null), meter.add);
    await expect(ai.writeBriefing([])).rejects.toThrow("no usable output");
    expect(meter.summary().models["claude-haiku-5-5"]).toEqual({ calls: 1, inputTokens: 100, outputTokens: 50 });
  });
});
