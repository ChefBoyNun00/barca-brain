import type { MatchRoom } from "@/domain/match-room";

/**
 * What can still be trusted in a saved room. One saved before kick-off knows nothing about the
 * match itself: its empty event list means "not started yet", not "no goals". So once the match
 * has kicked off, such a room keeps only announced lineups; with a guessed lineup nothing is left.
 */
export function roomToShow(room: MatchRoom | null, kickoffAt: Date, now: Date): MatchRoom | null {
  if (room === null) return null;
  const kickedOff = now.getTime() >= kickoffAt.getTime();
  const savedBeforeKickoff = room.updatedAt.getTime() < kickoffAt.getTime();
  if (!kickedOff || !savedBeforeKickoff) return room;
  if (room.lineupKind !== "confirmed") return null;
  return { ...room, events: null, playerOfTheMatch: null };
}
