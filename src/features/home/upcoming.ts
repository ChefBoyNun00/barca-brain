import type { SeasonMatch } from "@/domain/home";
import { getNextMatchIndex } from "./season-story";

/** The matches that follow the next one, which home already shows at the top. Soonest first. */
export function matchesAfterNext(matches: SeasonMatch[], now: Date, limit: number): SeasonMatch[] {
  const next = getNextMatchIndex(matches, now);
  if (next === -1) return [];
  return matches
    .slice(next + 1)
    .filter((match) => match.status === "scheduled")
    .slice(0, limit);
}
