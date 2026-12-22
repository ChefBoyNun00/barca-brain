import { describe, expect, it } from "vitest";
import type { MatchRoom } from "@/domain/match-room";
import { roomToShow } from "@/features/match-room/room-to-show";

const kickoff = new Date("2026-12-02T20:30:00Z");
const before = new Date("2026-11-30T23:13:00Z");
const after = new Date("2026-12-03T08:00:00Z");
const upcoming = { kickoffAt: kickoff, status: "scheduled" } as const;
const played = { kickoffAt: kickoff, status: "finished" } as const;

const room = (over: Partial<MatchRoom>): MatchRoom => ({
  barca: null,
  opponent: null,
  lineupKind: null,
  events: [],
  playerOfTheMatch: null,
  stadium: null,
  referee: null,
  stats: null,
  source: "highlightly",
  updatedAt: before,
  ...over,
});

describe("roomToShow", () => {
  it("keeps rooms saved from FotMob hidden", () => {
    expect(roomToShow(room({ source: "fotmob", updatedAt: after }), played, after)).toBeNull();
  });

  it("shows a room as saved until kick-off", () => {
    const saved = room({ lineupKind: "predicted" });
    expect(roomToShow(saved, upcoming, before)).toBe(saved);
  });

  it("never says 'no goals' from a room saved before kick-off", () => {
    expect(roomToShow(room({ lineupKind: "confirmed" }), played, after)?.events).toBeNull();
  });

  it("drops a guessed lineup once the match has started", () => {
    expect(roomToShow(room({ lineupKind: "predicted" }), played, after)).toBeNull();
    expect(roomToShow(room({ lineupKind: null }), played, after)).toBeNull();
  });

  it("keeps a room saved after kick-off, even with no events", () => {
    const saved = room({ updatedAt: after });
    expect(roomToShow(saved, played, after)).toBe(saved);
  });

  it("never tells the story of a match the page still calls not played", () => {
    // The Copa has no result in our own feed until one is entered.
    expect(roomToShow(room({ lineupKind: "confirmed", updatedAt: after }), upcoming, after)).toBeNull();
  });

  it("passes a missing room through", () => {
    expect(roomToShow(null, played, after)).toBeNull();
  });
});
