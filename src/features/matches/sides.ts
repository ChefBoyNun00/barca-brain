import { BARCA_CREST_URL, DISPLAY_LOCALES, DISPLAY_TIME_ZONE } from "@/config/display";
import type { SeasonMatch } from "@/domain/home";
import type { Language } from "@/i18n/dictionary";
import { formatScore } from "@/i18n/numbers";
import { displayTeam, isKickoffTimeKnown } from "../home/format";

export type Side = { name: string; logoUrl: string | null };

type Names = { barca: string; tbd: string };

/** The two sides as on a scoreboard (home first), with the score in the same order. */
export function matchSides(match: SeasonMatch, language: Language, names: Names) {
  const barca: Side = { name: names.barca, logoUrl: BARCA_CREST_URL };
  const opponent: Side = {
    name: match.opponent ? displayTeam(match.opponent.name, language) : names.tbd,
    logoUrl: match.opponent?.logoUrl ?? null,
  };
  // While it is being played the score is the live one; afterwards the result.
  const { goalsFor, goalsAgainst } = match.live ?? match;
  const scored = goalsFor !== null && goalsAgainst !== null;
  const [left, right] = match.isHome ? [barca, opponent] : [opponent, barca];
  const [leftGoals, rightGoals] = match.isHome
    ? [goalsFor, goalsAgainst]
    : [goalsAgainst, goalsFor];
  return {
    left,
    right,
    opponent,
    score: scored ? formatScore(language, leftGoals, rightGoals) : null,
  };
}

/** "22:00", or null while the kick-off time isn't set. */
export function kickoffTime(date: Date, language: Language): string | null {
  if (!isKickoffTimeKnown(date)) return null;
  return new Intl.DateTimeFormat(DISPLAY_LOCALES[language], {
    timeZone: DISPLAY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
