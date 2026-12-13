// v2 (2026-12-13): stories about different Barça teams are never merged. Else as v1.
import { SAME_STORIES_PROMPT as V1 } from "./topics.v1";

export const SAME_STORIES_PROMPT = `${V1}

Never group labels about different Barça teams: the men's first team, the women, youth sides and Barça Atlètic are each their own stories, even against an opponent of the same name on the same day.`;
