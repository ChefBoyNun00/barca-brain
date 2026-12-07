// v3 (2026-12-07): no kick-off times or TV channels (the press gives Spain's, not Israel's), and
// names from the app's own list, so one player is never spelled two ways. Otherwise as v2.
import { PERSON_NAMES_HE } from "@/config/names-he";
import {
  BRIEFING_TO_HEBREW_PROMPT as V2_BRIEFING,
  HEADLINES_TO_HEBREW_PROMPT as V2_HEADLINES,
  STORY_TO_HEBREW_PROMPT as V2_STORY,
} from "./hebrew.v2";

const NAMES = Object.entries(PERSON_NAMES_HE)
  .map(([name, hebrew]) => `${name} = ${hebrew.full}`)
  .join("; ");

const RULES = `- The one thing you leave out: a match's kick-off time and TV channel. They are for Spain or England, not Israel, so "on Tuesday at 21:00" becomes "ביום שלישי".
- These people are always spelled exactly like this (a surname alone takes its part of the name): ${NAMES}.
- Competitions:`;

const toV3 = (prompt: string) => prompt.replace("- Competitions:", () => RULES);

export const HEADLINES_TO_HEBREW_PROMPT = toV3(V2_HEADLINES);
export const STORY_TO_HEBREW_PROMPT = toV3(V2_STORY);
export const BRIEFING_TO_HEBREW_PROMPT = toV3(V2_BRIEFING);
