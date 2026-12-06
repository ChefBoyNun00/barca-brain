// v4 (2026-12-06): headlines and summaries no longer say "according to". The hedge stays, in the verb.
import { TRANSLATE_NEWS_PROMPT as V3, WRITE_BRIEFING_PROMPT as V3_BRIEFING } from "./news.v3";

export const TRANSLATE_NEWS_PROMPT = V3.replace(
  '"podría", "según" and "apunta a" must stay "could", "according to" and "looks set to".',
  '"podría" and "apunta a" must stay "could" and "looks set to". Never write "according to" or name the outlet: turn "según X" into a hedge in the verb, such as "could", "are interested in" or "reportedly".',
).replace('stay "according to a report", "may" and "closing in on"', 'become "reportedly", "may" and "closing in on"');

export const WRITE_BRIEFING_PROMPT = V3_BRIEFING.replace(
  "if it is a rumour, say so, and if only one outlet says it, name that outlet.",
  'if it is a rumour, say so through the verb ("could", "are interested in"). Never write "according to" or name an outlet.',
);
