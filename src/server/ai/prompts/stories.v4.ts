// v4 (2026-12-13): a written story said Barça "came from behind" when they had scored first, and did
// not say it was the women's team. Else as v3.
import { WRITE_STORY_PROMPT as V3 } from "./stories.v3";

export const WRITE_STORY_PROMPT = `${V3}

Accuracy comes before everything. A single wrong fact costs the reader's trust in the whole app.
- Say which team this is. If it is not the men's first team, name it in the headline and the standfirst ("Barça Women", "Barça U19s", "Barça Atlètic").
- Never work out what happened from a final score. Who scored first, a comeback, a late winner, the minute of a goal: write these only when a source states them.
- A preview written before a match and a report written after it are different things. Once the result is in, do not carry over what was expected before kick-off.
- When a source gives only a headline, take from it only what it says. A shorter story that is certainly true is better than a fuller one.`;
