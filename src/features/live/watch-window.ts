import { LIVE_FROM_MINUTES, LIVE_UNTIL_MINUTES } from "@/config/live";
import type { SeasonMatch } from "@/domain/home";
import { isKickoffTimeKnown } from "../home/format";

/** Whether a page showing these matches should keep itself up to date: one is close, or being played. */
export function hasMatchToWatch(matches: readonly SeasonMatch[], now: Date): boolean {
  return matches.some((match) => {
    if (match.live) return true;
    if (match.status !== "scheduled" && match.status !== "live") return false;
    if (!isKickoffTimeKnown(match.kickoffAt)) return false;
    const played = (now.getTime() - match.kickoffAt.getTime()) / 60_000;
    return played >= -LIVE_FROM_MINUTES && played <= LIVE_UNTIL_MINUTES;
  });
}
