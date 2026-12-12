// `npm run previews`: Claude's preview of each of Barça's next matches, for the Insights page.
// A preview is written only when its numbers changed since the last one (a new result, a new
// table), so a quiet day costs no Claude call.

import { createHash } from "node:crypto";
import { PREVIEW_MODEL } from "@/config/ai";
import { PREVIEWS_PER_RUN } from "@/config/insights";
import type { PreviewText } from "@/domain/brain";
import { allowedNumbers, buildPreviewBrief, unbackedNumbers, type PreviewBrief } from "@/features/insights/brain/brief";
import { buildBreakdowns, isFullBreakdown } from "@/features/insights/brain/build";
import { loadBrainData } from "@/features/insights/brain/load";
import type { PreviewAi } from "@/server/ai/preview-ai";
import { PREVIEW_PROMPT_VERSION } from "@/server/ai/prompts/preview.v1";
import type { Database } from "@/server/db/client";
import type { TeamScope } from "@/server/db/queries/home";
import { getStoredPreviewHashes, saveMatchPreview } from "@/server/db/queries/preview-writes";

export type PreviewsRunResult = {
  status: "success" | "failed";
  written: string[];
  unchanged: string[];
  warnings: string[];
  error?: string;
};

/** Same numbers, same prompt, same model: same hash, so no new preview. */
export const hashBrief = (brief: PreviewBrief) =>
  createHash("sha256").update(JSON.stringify({ brief, prompt: PREVIEW_PROMPT_VERSION, model: PREVIEW_MODEL })).digest("hex");

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function runPreviews(deps: {
  database: Database;
  ai: PreviewAi;
  scope: TeamScope;
  now?: Date;
}): Promise<PreviewsRunResult> {
  const { database, ai, scope, now = new Date() } = deps;
  const data = await loadBrainData(database, scope);
  if (!data) return { status: "success", written: [], unchanged: [], warnings: ["No league table stored yet"] };

  const breakdowns = buildBreakdowns(data, now).filter(isFullBreakdown).slice(0, PREVIEWS_PER_RUN);
  const stored = await getStoredPreviewHashes(database, breakdowns.map((b) => b.match.id));
  const written: string[] = [];
  const unchanged: string[] = [];
  const warnings: string[] = [];
  let failed = 0;

  for (const breakdown of breakdowns) {
    const id = breakdown.match.id;
    const label = `${breakdown.match.opponent?.name ?? "?"} (${id})`;
    if (breakdown.keys.length === 0) {
      warnings.push(`${label}: too few matches for keys, no preview`);
      continue;
    }
    const brief = buildPreviewBrief(breakdown);
    const hash = hashBrief(brief);
    const previous = stored.get(id);
    // Unchanged numbers and a Hebrew version already there: nothing to do.
    if (previous?.hash === hash && previous.hasHebrew) {
      unchanged.push(label);
      continue;
    }
    try {
      const en = await ai.write(brief);
      const unbacked = unbackedNumbers(en, allowedNumbers(brief));
      // A number the data cannot back is a made-up fact: no preview beats a wrong one. Next run tries again.
      if (unbacked.length > 0) throw new Error(`numbers not in the data: ${unbacked.join(", ")}`);
      if (en.body.length !== 3 || en.keyFacts.length !== 3) {
        throw new Error(`expected 3 paragraphs and 3 key facts, got ${en.body.length} and ${en.keyFacts.length}`);
      }
      let he: PreviewText | null = null;
      try {
        he = await ai.toHebrew(en);
      } catch (error) {
        // Stored without Hebrew: Hebrew readers see no preview rather than an English one, and the next run retries.
        warnings.push(`${label}: Hebrew failed: ${errorText(error)}`);
      }
      await saveMatchPreview(database, {
        fixtureId: id,
        model: PREVIEW_MODEL,
        promptVersion: PREVIEW_PROMPT_VERSION,
        inputsHash: hash,
        inputs: brief,
        en,
        he,
      });
      written.push(label);
    } catch (error) {
      failed += 1;
      warnings.push(`${label}: ${errorText(error)}`);
    }
  }

  const failedAll = failed > 0 && written.length === 0 && unchanged.length === 0;
  return {
    status: failedAll ? "failed" : "success",
    written,
    unchanged,
    warnings,
    ...(failedAll ? { error: "Every preview failed" } : {}),
  };
}
