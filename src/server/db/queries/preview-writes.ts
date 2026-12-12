// The preview job's reads and writes on match_previews.

import { z } from "zod";
import type { PreviewText } from "@/domain/brain";
import type { Db } from "../client";

/** The inputs hash of each stored preview, by fixture: a preview whose numbers are unchanged is not rewritten. */
export async function getStoredPreviewHashes(
  db: Db,
  fixtureIds: string[],
): Promise<Map<string, { hash: string; hasHebrew: boolean }>> {
  if (fixtureIds.length === 0) return new Map();
  const { rows } = await db.query(
    `select fixture_id, inputs_hash, preview_he is not null as has_hebrew
     from match_previews where fixture_id = any($1::uuid[])`,
    [fixtureIds],
  );
  return new Map(
    z
      .array(z.object({ fixture_id: z.string(), inputs_hash: z.string(), has_hebrew: z.boolean() }))
      .parse(rows)
      .map((row) => [row.fixture_id, { hash: row.inputs_hash, hasHebrew: row.has_hebrew }]),
  );
}

export async function saveMatchPreview(
  db: Db,
  preview: {
    fixtureId: string;
    model: string;
    promptVersion: string;
    inputsHash: string;
    inputs: unknown;
    en: PreviewText;
    he: PreviewText | null;
  },
): Promise<void> {
  await db.query(
    `insert into match_previews (fixture_id, model, prompt_version, inputs_hash, inputs, preview_en, preview_he)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (fixture_id) do update set
       model = excluded.model,
       prompt_version = excluded.prompt_version,
       inputs_hash = excluded.inputs_hash,
       inputs = excluded.inputs,
       preview_en = excluded.preview_en,
       preview_he = excluded.preview_he,
       created_at = now()`,
    [
      preview.fixtureId,
      preview.model,
      preview.promptVersion,
      preview.inputsHash,
      JSON.stringify(preview.inputs),
      JSON.stringify(preview.en),
      preview.he === null ? null : JSON.stringify(preview.he),
    ],
  );
}
