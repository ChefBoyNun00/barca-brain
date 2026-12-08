// v4 (2026-12-08): the mistakes found in real stories, each with the right Hebrew: an injured player
// "נפסל" (which means suspended), words glued to "את", literal translations. Otherwise as v3.
import {
  BRIEFING_TO_HEBREW_PROMPT as V3_BRIEFING,
  HEADLINES_TO_HEBREW_PROMPT as V3_HEADLINES,
  STORY_TO_HEBREW_PROMPT as V3_STORY,
} from "./hebrew.v3";

const RULES = `- Football English means something else in Hebrew when taken word for word. Write:
  - "ruled out" through injury: "ייעדר" or "יחמיץ". "נפסל" is only for a disallowed goal, and a suspended player is "מורחק" or "מושעה".
  - "linked with": "מקושר ל", never "קשור ל".
  - "rest players": "לתת מנוחה ל".
  - "opened the scoring": "פתח את הכיבושים". It does not say what the score is now.
  - "challenge": "תיקול". "Header": "נגיחה".
  - a coach's or team's "record" of wins and losses: "מאזן". "שיא" is only a best-ever mark.
  - "top eight": "שמונה הראשונות". "Odds": "יחסי הימורים". "Adductor": "השריר המקרב".
  - "mature" of a team: "בשלה". "בוגרת" is the senior team.
  - "watched" or "assessed" by a club: "להיבחן". "להיבדק" is a medical.
  - a club's youth team is "קבוצת הנוער". "נבחרת" is only a national team.
  - Spanish age groups by age, never spelled out: alevín is "עד גיל 12", infantil "עד גיל 14", cadete "עד גיל 16", juvenil "עד גיל 19". Femení or Femenino is "קבוצת הנשים".
  - "Sunday night": "ביום ראשון בערב". "מוצאי" goes only with שבת or a holiday.
  - "the Johan" is the youth and women's ground: "אצטדיון יוהאן קרויף".
- Barça's Israeli player Orian Goren is "אוריין גורן". Haaland is "הולאנד", Gvardiol "גווארדיול", Maresca "מארסקה", Barça Atlètic "בארסה אתלטיק".
- Before you answer, read your Hebrew once as an Israeli sports editor: a space after every "את", gender and number that agree ("שני מועדונים", "המסר שובר הלב"), and no sentence an Israeli would have to read twice.
- Competitions:`;

const toV4 = (prompt: string) => prompt.replace("- Competitions:", () => RULES);

export const HEADLINES_TO_HEBREW_PROMPT = toV4(V3_HEADLINES);
export const STORY_TO_HEBREW_PROMPT = `${toV4(V3_STORY)} Each item in body becomes exactly one item: never split or join paragraphs.`;
export const BRIEFING_TO_HEBREW_PROMPT = toV4(V3_BRIEFING);
