// v5 (2026-12-13): a women's match was read as the men's, and basketball as football. Every headline
// now names a team that is not the men's first team, and other sports are spelled out. Else as v4.
import { TRANSLATE_NEWS_PROMPT as V4, WRITE_BRIEFING_PROMPT } from "./news.v4";

export { WRITE_BRIEFING_PROMPT };

export const TRANSLATE_NEWS_PROMPT = `${V4}

Which team it is matters more than anything else here. Readers assume a headline is about the men's first team unless it says otherwise.
- The women's team, the under-19s and other youth sides, and Barça Atlètic: say so in titleEn ("Barça Women", "Barça U19s", "Barça Atlètic"), and in the topic label ("women-", "youth-", "atletic-"). Such a story never shares a label with a men's one.
- Barça also has basketball and other sports under the same name: relevant is false. Signs include the Euroleague and its clubs, Liga U, the ACB, the Palau, and players who are not in the squad list playing a European away tie.`;
