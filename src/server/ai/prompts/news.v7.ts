// v7 (2026-12-24): two facts the first daily briefing got wrong. The BBC's "record La Liga goalscoring
// season" became Messi's "La Liga goalscoring record", which is his career total, and a renewal the club
// had only agreed was headlined as signed. Else as v6.
import { TRANSLATE_NEWS_PROMPT as V6, WRITE_BRIEFING_PROMPT as V6_BRIEFING } from "./news.v6";

const RECORDS = `Say exactly which record it is. Most goals in one season, in a calendar year and in a whole career are different records: "Messi's record La Liga goalscoring season" is "Messi's single-season La Liga scoring record", never "Messi's La Liga goalscoring record". If the source does not say which record it is, do not guess.`;

export const TRANSLATE_NEWS_PROMPT = `${V6}

${RECORDS}`;

export const WRITE_BRIEFING_PROMPT = `${V6_BRIEFING}

${RECORDS}

An agreement is not yet a signing. When the reports say a contract is agreed, extended or renewed, use those words, in the headline too ("Bernal extends until 2031"). Write "signs" or "signed" only when a report says the player has signed.`;
