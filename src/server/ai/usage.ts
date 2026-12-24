import { MODEL_PRICES, type PricedModel } from "@/config/ai";

type Tokens = { input_tokens: number; output_tokens: number };
export type AddUsage = (model: PricedModel, usage: Tokens) => void;

/** Adds up what a run asked of Claude, so its log says what it cost. An estimate, not the bill. */
export function createUsageMeter() {
  const models: Partial<Record<PricedModel, { calls: number; inputTokens: number; outputTokens: number }>> = {};
  let usd = 0;

  const add: AddUsage = (model, usage) => {
    const total = (models[model] ??= { calls: 0, inputTokens: 0, outputTokens: 0 });
    total.calls += 1;
    total.inputTokens += usage.input_tokens;
    total.outputTokens += usage.output_tokens;
    const price = MODEL_PRICES[model];
    usd += (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1_000_000;
  };

  return { add, summary: () => ({ estimatedUsd: Number(usd.toFixed(4)), models }) };
}
