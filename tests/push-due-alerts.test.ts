import { describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import { alertKey, dueAlerts } from "@/server/push/due-alerts";

const now = new Date("2026-12-20T18:00:00Z");
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

function match(over: Partial<SeasonMatch>): SeasonMatch {
  return {
    id: "m1",
    kickoffAt: minutes(30),
    status: "scheduled",
    competition: "Primera Division",
    isLeague: true,
    round: "Matchday 18",
    opponent: { id: "t1", name: "RCD Espanyol de Barcelona", logoUrl: null },
    isHome: false,
    goalsFor: null,
    goalsAgainst: null,
    halfTimeFor: null,
    halfTimeAgainst: null,
    ...over,
  };
}

describe("which alerts are due", () => {
  it("sends the reminder inside the last hour before kick-off", () => {
    expect(dueAlerts([match({ kickoffAt: minutes(45) })], new Set(), now)).toEqual([
      { match: expect.objectContaining({ id: "m1" }), kind: "kickoff", detail: "" },
    ]);
  });

  it("waits while kick-off is more than an hour away, and stops once it has started", () => {
    expect(dueAlerts([match({ kickoffAt: minutes(61) })], new Set(), now)).toEqual([]);
    expect(dueAlerts([match({ kickoffAt: minutes(-1) })], new Set(), now)).toEqual([]);
  });

  it("never sends a reminder for a kick-off time that is only a placeholder", () => {
    const placeholder = new Date("2026-12-20T00:00:00Z");
    expect(dueAlerts([match({ kickoffAt: placeholder })], new Set(), new Date("2026-12-19T23:30:00Z"))).toEqual([]);
  });

  it("ignores postponed and cancelled matches", () => {
    expect(dueAlerts([match({ status: "postponed" }), match({ id: "m2", status: "cancelled" })], new Set(), now)).toEqual([]);
  });

  it("sends the result for a match that finished with a score, not before", () => {
    const finished = match({ status: "finished", kickoffAt: minutes(-150), goalsFor: 3, goalsAgainst: 0 });
    expect(dueAlerts([finished], new Set(), now).map((d) => d.kind)).toEqual(["result"]);
    expect(dueAlerts([{ ...finished, status: "live" }], new Set(), now)).toEqual([]);
    expect(dueAlerts([{ ...finished, goalsFor: null }], new Set(), now)).toEqual([]);
  });

  it("drops results that are hours old, so switching on never floods anyone", () => {
    const old = match({ status: "finished", kickoffAt: minutes(-7 * 60), goalsFor: 1, goalsAgainst: 0 });
    expect(dueAlerts([old], new Set(), now)).toEqual([]);
  });

  it("does not send what was already sent", () => {
    const sent = new Set([alertKey("m1", "kickoff")]);
    expect(dueAlerts([match({ kickoffAt: minutes(30) })], sent, now)).toEqual([]);
  });
});
