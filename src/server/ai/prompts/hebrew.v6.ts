// v6 (2026-12-24): a trial briefing wrote a goalscoring record as a record of marks ("שיא הציונים") and
// "הודיעה המועדון", a feminine verb for a masculine club. The briefing only; the rest is v5.
import { BRIEFING_TO_HEBREW_PROMPT as V5_BRIEFING } from "./hebrew.v5";

export { HEADLINES_TO_HEBREW_PROMPT, STORY_TO_HEBREW_PROMPT } from "./hebrew.v5";

const RULES = `- A goalscoring record is "שיא הכיבושים" or "שיא השערים". "ציונים" are marks out of ten, never goals.
- "המועדון" is masculine, also when it means Barça: "המועדון הודיע", "כך הודיע המועדון". "בארסה" and "ברצלונה" are feminine: "בארסה הודיעה". Match every verb to the word it belongs to, also when the verb comes first.
- Competitions:`;

export const BRIEFING_TO_HEBREW_PROMPT = V5_BRIEFING.replace("- Competitions:", () => RULES);
