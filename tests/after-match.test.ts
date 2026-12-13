import { describe, expect, it } from "vitest";
import { shouldRefreshTable, type TableRefreshState } from "@/server/ingest/after-match";

const now = new Date("2026-11-29T18:30:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

/** Barça kicked off three hours ago; the table still has them on 13 games of 14. */
const behind: TableRefreshState = {
  lastKickoffAt: hoursAgo(3),
  expectedPlayed: 14,
  tablePlayed: 13,
  lastRunAt: hoursAgo(20),
};

describe("refreshing the table after a match", () => {
  it("refreshes when the table is missing a match Barça just played", () => {
    expect(shouldRefreshTable(behind, now)).toEqual({ refresh: true });
  });

  it("stops once the table counts the match", () => {
    expect(shouldRefreshTable({ ...behind, tablePlayed: 14 }, now).refresh).toBe(false);
  });

  it("waits half an hour between tries, so a slow provider cannot eat the daily budget", () => {
    expect(shouldRefreshTable({ ...behind, lastRunAt: hoursAgo(0.25) }, now).refresh).toBe(false);
    expect(shouldRefreshTable({ ...behind, lastRunAt: hoursAgo(0.75) }, now).refresh).toBe(true);
  });

  it("leaves it to the nightly ingest once the match is hours old", () => {
    expect(shouldRefreshTable({ ...behind, lastKickoffAt: hoursAgo(31) }, now).refresh).toBe(false);
  });

  it("refreshes when there is no table yet", () => {
    expect(shouldRefreshTable({ ...behind, tablePlayed: null }, now).refresh).toBe(true);
  });

  it("does nothing before the first league match", () => {
    expect(
      shouldRefreshTable({ ...behind, lastKickoffAt: null, expectedPlayed: 0, tablePlayed: null }, now)
        .refresh,
    ).toBe(false);
  });
});
