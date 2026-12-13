// v5 (2026-12-13): "Barça's latest thrashing", a big win, was published as Barça's humiliating defeat.
// Otherwise as v4.
import {
  BRIEFING_TO_HEBREW_PROMPT as V4_BRIEFING,
  HEADLINES_TO_HEBREW_PROMPT as V4_HEADLINES,
  STORY_TO_HEBREW_PROMPT as V4_STORY,
} from "./hebrew.v4";

const RESULT_RULE = `- Never swap who won. "Barça's thrashing", "rout" or "demolition" usually means the big win Barça handed out: write "הניצחון הגדול של בארסה" or "בארסה הביסה". "הפסד", "תבוסה", "מפלה" and "השפלה" belong only to the side the English says lost. If the English does not say who lost, do not write that anyone did.
- Competitions:`;

const toV5 = (prompt: string) => prompt.replace("- Competitions:", () => RESULT_RULE);

export const HEADLINES_TO_HEBREW_PROMPT = toV5(V4_HEADLINES);
export const STORY_TO_HEBREW_PROMPT = toV5(V4_STORY);
export const BRIEFING_TO_HEBREW_PROMPT = toV5(V4_BRIEFING);
