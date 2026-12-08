import { describe, expect, it } from "vitest";
import type { MatchRoom } from "@/domain/match-room";
import { roomToShow } from "@/features/match-room/room-to-show";

const kickoff = new Date("2026-12-02T20:30:00Z");
const before = new Date("2026-11-30T23:13:00Z");
const after = new Date("2026-12-03T08:00:00Z");

const room = (over: Partial<MatchRoom>): MatchRoom => ({
  barca: null,
  opponent: null,
  lineupKind: null,
  events: [],
  playerOfTheMatch: null,
  stadium: null,
  referee: null,
  updatedAt: before,
  ...over,
});

describe("roomToShow", () => {
  it("shows a room as saved until kick-off", () => {
    const saved = room({ lineupKind: "predicted" });
    expect(roomToShow(saved, kickoff, before)).toBe(saved);
  });

  it("never says 'no goals' from a room saved before kick-off", () => {
    expect(roomToShow(room({ lineupKind: "confirmed" }), kickoff, after)?.events).toBeNull();
  });

  it("drops a guessed lineup once the match has started", () => {
    expect(roomToShow(room({ lineupKind: "predicted" }), kickoff, after)).toBeNull();
    expect(roomToShow(room({ lineupKind: null }), kickoff, after)).toBeNull();
  });

  it("keeps a room saved after kick-off, even with no events", () => {
    const saved = room({ updatedAt: after });
    expect(roomToShow(saved, kickoff, after)).toBe(saved);
  });

  it("passes a missing room through", () => {
    expect(roomToShow(null, kickoff, after)).toBeNull();
  });
});
