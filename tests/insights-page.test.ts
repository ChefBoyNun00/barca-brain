// The Insights page with little or nothing to show: before the first ingest, and with results but
// no match numbers. Each must say so or leave the section out, never print an empty or broken one.

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CompetitionResult } from "@/domain/brain";
import type { BrainData } from "@/features/insights/brain/build";

const stored = vi.hoisted(() => ({ data: null as unknown }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/server/db/app-database", () => ({ getAppDatabase: () => ({}) }));
vi.mock("@/server/db/team-scope", () => ({ getCurrentTeamScope: () => ({ season: 2026 }) }));
vi.mock("@/server/db/queries/brain", () => ({ getRemainingLeagueMatches: async () => [] }));
vi.mock("@/server/db/queries/match-room", () => ({ getPlayedRooms: async () => new Map() }));
vi.mock("@/server/db/queries/squad", () => ({ getSquad: async () => [] }));
vi.mock("@/features/insights/brain/load", () => ({ loadBrainData: async () => stored.data }));

const { InsightsPage } = await import("@/features/insights/view/InsightsPage");
const html = async () => renderToStaticMarkup(await InsightsPage());

const team = (id: string) => ({ id, name: id, logoUrl: null });
const win: CompetitionResult = {
  id: "one",
  competitionId: "league",
  competition: "La Liga",
  isLeague: true,
  kickoffAt: new Date("2026-08-16T19:00:00Z"),
  home: team("barca"),
  away: team("b"),
  homeGoals: 2,
  awayGoals: 0,
  homeGoalsHalfTime: 1,
  awayGoalsHalfTime: 0,
};

const season = (results: CompetitionResult[]): BrainData => ({
  barcaId: "barca",
  matches: [],
  results,
  standings: [
    { competitionId: "league", teamId: "barca", rank: 1, points: 3, played: 1 },
    { competitionId: "league", teamId: "b", rank: 2, points: 0, played: 1 },
  ],
  scorers: [],
});

describe("the Insights page with little to show", () => {
  beforeEach(() => {
    stored.data = null;
  });

  for (const [name, data] of [
    ["before the first ingest", null],
    ["before the first match", season([])],
    ["after one match, without match numbers", season([win])],
  ] as const) {
    it(`${name}: says what is missing and prints no broken number`, async () => {
      stored.data = data;
      const page = await html();
      expect(page).toContain("iv-thin");
      expect(page).not.toContain('id="close"');
      expect(page).not.toMatch(/NaN|Infinity|undefined|\[object/);
    });
  }

  it("shows the title race from the first result", async () => {
    stored.data = season([win]);
    expect(await html()).toContain('id="title"');
  });
});
