import { KICKOFF_LEAD_MINUTES, RESULT_WINDOW_HOURS, type AlertKind } from "@/config/push";
import type { SeasonMatch } from "@/domain/home";
import { isKickoffTimeKnown } from "@/features/home/format";

/** `detail` tells two alerts of one kind apart: a goal's score, Barça's first ("2-1"). Else empty. */
export type DueAlert = { match: SeasonMatch; kind: AlertKind; detail: string };

/** How the record of sent alerts is keyed, so a rerun never sends the same one twice. */
export const alertKey = (fixtureId: string, kind: AlertKind, detail = "") => `${fixtureId}:${kind}:${detail}`;

/** The most goals any alert already sent for this match counted. */
function goalsAnnounced(fixtureId: string, alreadySent: ReadonlySet<string>): number {
  const start = `${fixtureId}:goal:`;
  const totals = [...alreadySent]
    .filter((key) => key.startsWith(start))
    .map((key) => key.slice(start.length).split("-").reduce((sum, goals) => sum + Number(goals), 0));
  return Math.max(0, ...totals);
}

/**
 * The alerts to send right now. Pure: the clock and the record of what was already sent come in.
 *  - kickoff: a scheduled match with a real kick-off time, less than an hour away.
 *  - lineup: the teams are named and the match has not started.
 *  - goal: the live score has a goal nobody was told about. Only the score as it stands is sent, so
 *    a restart never sends a backlog, and a goal taken back (VAR) sends nothing.
 *  - result: a finished match with a score that kicked off in the last few hours.
 */
export function dueAlerts(
  matches: readonly SeasonMatch[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  /** Matches whose announced teams are saved. */
  lineupsOut: ReadonlySet<string> = new Set(),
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
      due.push({ match, kind: "kickoff", detail: "" });
    }

    if (
      match.status === "scheduled" &&
      untilKickoff > 0 &&
      lineupsOut.has(match.id) &&
      !alreadySent.has(alertKey(match.id, "lineup"))
    ) {
      due.push({ match, kind: "lineup", detail: "" });
    }

    if (match.live) {
      const { goalsFor, goalsAgainst } = match.live;
      const detail = `${goalsFor}-${goalsAgainst}`;
      const total = goalsFor + goalsAgainst;
      if (total > 0 && total >= goalsAnnounced(match.id, alreadySent) && !alreadySent.has(alertKey(match.id, "goal", detail))) {
        due.push({ match, kind: "goal", detail });
      }
    }

    if (
      match.status === "finished" &&
      match.goalsFor !== null &&
      match.goalsAgainst !== null &&
      sinceKickoff > 0 &&
      sinceKickoff <= RESULT_WINDOW_HOURS * 3_600_000 &&
      !alreadySent.has(alertKey(match.id, "result"))
    ) {
      due.push({ match, kind: "result", detail: "" });
    }
  }
  return due;
}
