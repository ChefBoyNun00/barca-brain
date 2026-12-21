import { KICKOFF_LEAD_MINUTES, RESULT_WINDOW_HOURS, type AlertKind } from "@/config/push";
import type { SeasonMatch } from "@/domain/home";
import { isKickoffTimeKnown } from "@/features/home/format";

export type DueAlert = { match: SeasonMatch; kind: AlertKind };

/** How the record of sent alerts is keyed, so a rerun never sends the same one twice. */
export const alertKey = (fixtureId: string, kind: AlertKind) => `${fixtureId}:${kind}`;

/**
 * The alerts to send right now. Pure: the clock and the record of what was already sent come in.
 *  - kickoff: a scheduled match with a real kick-off time, less than an hour away.
 *  - result: a finished match with a score that kicked off in the last few hours.
 */
export function dueAlerts(
  matches: readonly SeasonMatch[],
  alreadySent: ReadonlySet<string>,
  now: Date,
): DueAlert[] {
  const due: DueAlert[] = [];
  for (const match of matches) {
    const untilKickoff = match.kickoffAt.getTime() - now.getTime();
    const sinceKickoff = -untilKickoff;

    if (
      match.status === "scheduled" &&
      isKickoffTimeKnown(match.kickoffAt) &&
      untilKickoff > 0 &&
      untilKickoff <= KICKOFF_LEAD_MINUTES * 60_000 &&
      !alreadySent.has(alertKey(match.id, "kickoff"))
    ) {
      due.push({ match, kind: "kickoff" });
    }

    if (
      match.status === "finished" &&
      match.goalsFor !== null &&
      match.goalsAgainst !== null &&
      sinceKickoff > 0 &&
      sinceKickoff <= RESULT_WINDOW_HOURS * 3_600_000 &&
      !alreadySent.has(alertKey(match.id, "result"))
    ) {
      due.push({ match, kind: "result" });
    }
  }
  return due;
}
