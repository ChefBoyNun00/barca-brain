// v6 (2026-12-23): only stories that matter. A lone headline, "Mbappé has made a major decision about
// his future", reached the page without saying what the decision was. Doubtful articles are now left
// out, and the empty kinds are named. Else as v5.
import { TRANSLATE_NEWS_PROMPT as V5, WRITE_BRIEFING_PROMPT } from "./news.v5";

export { WRITE_BRIEFING_PROMPT };

export const TRANSLATE_NEWS_PROMPT = `${V5.replace(
  "relevant: true if a Barça fan would want to see it.",
  "relevant: true only if it tells a Barça fan something that matters about Barça.",
)
  .replace(
    "anything said by or about Barça players and staff (past transfers, national team call-ups, a rival praising a Barça player)",
    "news about Barça players and staff that affects the team, their future, their fitness or their standing",
  )
  .replace("When unsure, use true.", "When unsure, use false.")}

Fewer, better stories: a reader's time is worth more than a full page. relevant is also false for:
- A headline that teases and, with its snippet, does not say what happened: "has made a major decision", "the surprising message", "good news for Flick", "you won't believe". If the headline or the snippet does say it, judge it by that fact.
- Another club's player or coach, such as Kylian Mbappé, unless the news itself is about Barça: a move to or from Barça, a match against Barça, or a clash with a Barça player. Naming Barça in passing is not enough.
- Filler: merchandise, toys, lottery wins, haircuts, holidays, families, celebrity gossip, greetings, polls, viral clips and fan reactions, "on this day" pieces and lists of old players.
- Columns that only give a view and report nothing new.

What matters: results and matches, injuries and returns, transfers and contracts, the coach's plans and words, club decisions, money and the stadium, discipline and court cases, records and awards, and young players breaking through. An Israeli player at Barça matters to our readers.`;
