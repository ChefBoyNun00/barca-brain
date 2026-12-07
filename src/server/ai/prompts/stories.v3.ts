// v3 (2026-12-07): no kick-off times or TV channels. The press gives Spain's, our readers are in
// Israel, and the app's match pages already show the right ones. Otherwise as v2.
import { WRITE_STORY_PROMPT as V2 } from "./stories.v2";

export const WRITE_STORY_PROMPT = V2.replace(
  "- Keep every hedge.",
  `- Never give a match's kick-off time or TV channel, in any field: the press gives them for its own country, not the reader's. The day is enough ("on Tuesday").
- Keep every hedge.`,
);
