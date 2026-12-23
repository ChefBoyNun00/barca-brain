import { FOTMOB_SHOWN } from "@/config/match-room";
import type { SeasonMatch } from "@/domain/home";
import type { MatchRoom } from "@/domain/match-room";

/**
 * What can still be trusted in a saved room. One saved before kick-off knows nothing about the
 * match itself: its empty event list means "not started yet", not "no goals". So once the match
 * has kicked off, such a room keeps only announced lineups; with a guessed lineup nothing is left.
 * A room saved after kick-off waits until our own feed has the result too, so the page never shows
 * goals under "not played yet"; a match with a live score is past that point. Rooms saved from FotMob stay hidden while FOTMOB_SHOWN is off.
 */
export function roomToShow(
  room: MatchRoom | null,
  { kickoffAt, status, live }: Pick<SeasonMatch, "kickoffAt" | "status" | "live">,
  now: Date,
): MatchRoom | null {
  if (room === null) return null;
  if (room.source === "fotmob" && !FOTMOB_SHOWN) return null;
  const kickedOff = now.getTime() >= kickoffAt.getTime();
  const savedBeforeKickoff = room.updatedAt.getTime() < kickoffAt.getTime();
  if (!savedBeforeKickoff && status !== "finished" && !live) return null;
  if (!kickedOff || !savedBeforeKickoff) return room;
  if (room.lineupKind !== "confirmed") return null;
  return { ...room, events: null, playerOfTheMatch: null };
}
