import type { SeasonMatch } from "@/domain/home";
import { getLastPlayedIndex } from "../home/season-story";

/** The Matches page shows the season in two halves, so a result is never buried under fixtures. */
export const MATCH_VIEWS = ["upcoming", "results"] as const;
export type MatchView = (typeof MATCH_VIEWS)[number];

export const viewOf = (match: SeasonMatch): MatchView =>
  match.status === "finished" ? "results" : "upcoming";

export const inView = (matches: readonly SeasonMatch[], view: MatchView): SeasonMatch[] =>
  matches.filter((match) => viewOf(match) === view);

/** Upcoming while anything is still to come; Results once the season is over. */
export const defaultView = (matches: readonly SeasonMatch[]): MatchView =>
  matches.length > 0 && matches.every((match) => viewOf(match) === "results") ? "results" : "upcoming";

/** The latest match with a final score, or null before the first one. */
export function lastResult(matches: readonly SeasonMatch[]): SeasonMatch | null {
  const all = [...matches];
  return all[getLastPlayedIndex(all)] ?? null;
}
