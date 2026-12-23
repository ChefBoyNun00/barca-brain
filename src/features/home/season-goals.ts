import type { SeasonMatch } from "@/domain/home";
import { getMatchOutcome } from "./season-story";

/** A played match, with Barça's goals in it and in the season up to and including it. */
export type GoalStep = { match: SeasonMatch; position: number; goals: number; total: number };

/** Every played match in order, with the running goal count. `position` is its place in the season. */
export function goalSteps(matches: SeasonMatch[]): GoalStep[] {
  let total = 0;
  return matches.flatMap((match, position) => {
    if (getMatchOutcome(match) === null) return [];
    const goals = match.goalsFor ?? 0;
    total += goals;
    return [{ match, position, goals, total }];
  });
}

/** Wins in a row up to the latest result. */
export function currentWinRun(steps: GoalStep[]): number {
  const lastSlip = steps.findLastIndex(({ match }) => getMatchOutcome(match) !== "W");
  return steps.length - 1 - lastSlip;
}

/** The played match nearest to a place in the season, so a finger on an empty bar still finds one. */
export function nearestStep(steps: GoalStep[], position: number): number {
  let nearest = 0;
  steps.forEach((step, index) => {
    if (Math.abs(step.position - position) < Math.abs(steps[nearest]!.position - position)) nearest = index;
  });
  return nearest;
}
