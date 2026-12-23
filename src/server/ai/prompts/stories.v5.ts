// v5 (2026-12-23): a short summary a fan understands on its own, instead of everything the press has
// reported. Else as v4.
import { WRITE_STORY_PROMPT as V4 } from "./stories.v4";

export const WRITE_STORY_PROMPT = `${V4.replace(
  "so it must hold everything the press has reported, clearly, in good English.",
  "so it must tell them what is going on, briefly and clearly, in good English.",
)
  .replace("Write one complete story from all of it.", "Write one short summary of the story from all of it.")
  .replace(
    "- body: one paragraph per idea, two to four sentences each. One paragraph if the sources are only a headline or two; up to six when the coverage is rich.",
    "- body: two or three short paragraphs, two or three sentences each, 140 words at most. The first says what happened, with the names, numbers and dates. The next says why it matters or how it came to this, only if the sources tell you; with thin sources, use every fact they hold in one or two paragraphs and stop. Leave out side details, repeats and minor reactions.",
  )}

The reader should finish it knowing what is going on, without opening another site.
- Say the thing itself. Never write that someone "made a decision", "sent a message" or "gave an update" without saying what it was.
- The headline, the standfirst and the body each add something. Never open the body by repeating the standfirst.
- Say who a person is when a fan may not know them, if the sources do ("the 17-year-old midfielder").
- Every sentence carries a fact from the sources. Stop when the facts run out. Never close with a line about fans watching, what remains to be seen, or how likely it now looks, never say the same fact twice in other words, and never write what the reports or the club have not said ("Barça have not announced a date", "the reports give no timetable", "no further details").`;
