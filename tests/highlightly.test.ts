import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MatchRoomDetails, MatchRoomEvent } from "@/domain/match-room";
import type { Database } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getMatchRoom, getPlayedRooms } from "@/server/db/queries/match-room";
import { saveMatchRoom } from "@/server/db/queries/match-room-writes";
import { roomNeeded, runMatchDetails } from "@/server/match-room/run-match-details";
import type { FetchHighlightly } from "@/server/providers/highlightly/client";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";
import { createIngestedDatabase } from "./helpers/ingested-database";

const recorded = (name: string): unknown =>
  JSON.parse(readFileSync(`tests/fixtures/highlightly/${name}.json`, "utf8"));

const MATCHES: Record<string, string> = {
  "1336492029": "real-sociedad-home",
  "1336447777": "atletico-away",
  "1336398419": "racing-own-goal",
};
const NAMES = ["Raphinha", "Jules Koundé", "Pau Cubarsí", "Fermín López", "Xavi Espart", "Gavi", "Pablo Gavira"];

/** Replays recorded Highlightly replies and counts them. `edit` changes one on its way out. */
function replay(edit: (path: string, body: unknown) => unknown = (_path, body) => body) {
  const calls: string[] = [];
  let left = 100;
  const fetchReply: FetchHighlightly = async (path, params) => {
    calls.push(path);
    left -= 1;
    const [, kind, id = ""] = path.split("/");
    const file = !id
      ? `list-${"homeTeamId" in params ? "home" : "away"}`
      : `${MATCHES[id]}-${kind === "matches" ? "match" : kind}`;
    if (id && !MATCHES[id]) throw new Error(`No recording for ${path}`);
    return { body: edit(path, structuredClone(recorded(file))), requestsLeft: left };
  };
  return { fetchReply, calls };
}

async function details(id: string, edit?: Parameters<typeof replay>[0]) {
  const warnings: string[] = [];
  const provider = createHighlightlyProvider(replay(edit).fetchReply);
  const found = await provider.getMatchRoom({ externalId: id, played: true, barcaNames: NAMES }, warnings);
  if (!found) throw new Error("No room");
  return { room: found, warnings };
}

const goals = (room: MatchRoomDetails) =>
  (room.events ?? []).filter((event) => /goal/.test(event.kind)).map(
    (event: MatchRoomEvent) => `${event.minute} ${event.kind} ${event.player} ${event.forBarca ? "for" : "against"}`,
  );

describe("a Highlightly match", () => {
  it("lists Barça's matches from both sides of the draw", async () => {
    const list = await createHighlightlyProvider(replay().fetchReply).listBarcaMatches(2026);
    expect(list.find((match) => match.externalId === "1336447777")).toEqual({
      externalId: "1336447777",
      kickoffAt: new Date("2026-11-08T20:00:00Z"),
      barcaIsHome: false,
      finished: true,
      calledOff: false,
      leagueId: "119924",
      round: "Regular Season - 12",
      opponent: { externalId: "451814", name: "Atlético Madrid", logoUrl: null },
      homeGoals: 1,
      awayGoals: 2,
    });
    expect(list.find((match) => match.externalId === "1336492029")?.barcaIsHome).toBe(true);
    expect(list.find((match) => match.externalId === "1336516708")?.finished).toBe(false);
  });

  it("tells a home match from Barça's side, with names fans know", async () => {
    const { room, warnings } = await details("1336492029");
    expect(warnings).toEqual([]);
    expect(room.lineupKind).toBe("confirmed");
    expect(room.barca?.formation).toBe("4-3-3");
    expect(room.barca?.starters.map((player) => player.name)).toEqual([
      "Joan García", "Gerard Martín", "Eric García", "Pau Cubarsí", "Jules Koundé", "Dani Olmo",
      "Rodri", "Fermín López", "A. Gordon", "Raphinha", "K. Adeyemi",
    ]);
    expect(room.opponent?.starters).toHaveLength(11);
    expect(goals(room)).toEqual(["1 goal Raphinha for", "5 goal Raphinha for", "51 goal João Cancelo for"]);
    expect(room.events?.find((event) => event.kind === "red")).toMatchObject({ player: "Gerard Martín", minute: 38, forBarca: true });
    expect(room.stadium).toBe("Camp Nou");
    // Highlightly says nothing about who is injured, which is not the same as nobody.
    expect(room.barca?.absences).toBeNull();
  });

  it("gives ratings and substitution times", async () => {
    const { room } = await details("1336492029");
    const player = (name: string) =>
      [...(room.barca?.starters ?? []), ...(room.barca?.bench ?? [])].find((one) => one.name === name);
    expect(player("Raphinha")).toMatchObject({ rating: 9.67, shirtNumber: 11, subbedOffAt: 72, subbedOnAt: null });
    expect(player("Xavi Espart")).toMatchObject({ rating: 6.83, subbedOnAt: 72, subbedOffAt: null });
    expect(player("Gavi")).toMatchObject({ subbedOnAt: 90 });
    expect(player("Marc Bernal")).toMatchObject({ rating: null, subbedOnAt: null });
  });

  it("puts the left-back on the left and the keeper in goal, in the page's coordinates", async () => {
    const { room } = await details("1336492029");
    const at = (name: string) => room.barca?.starters.find((player) => player.name === name)?.pitch;
    // The page draws x from right to left and y from Barça's goal up.
    expect(at("Gerard Martín")!.x).toBeGreaterThan(at("Jules Koundé")!.x);
    expect(at("Joan García")!.y).toBeLessThan(at("Jules Koundé")!.y);
    expect(at("Jules Koundé")!.y).toBeLessThan(at("Raphinha")!.y);
    // Clear of both edges, where a shirt or a name would be cut off.
    expect(at("Joan García")!.y).toBeGreaterThanOrEqual(0.1);
    expect(at("Raphinha")!.y).toBeLessThanOrEqual(0.9);
  });

  it("keeps each side's match numbers on its own side", async () => {
    const home = (await details("1336492029")).room;
    expect(home.stats).toEqual({
      barca: { possession: 61, xg: 2.85, shots: 20, shotsOnTarget: 7, bigChances: 3 },
      opponent: { possession: 39, xg: 0.9, shots: 11, shotsOnTarget: 4, bigChances: 1 },
    });
    const away = (await details("1336447777")).room;
    expect(goals(away)).toEqual([
      "10 goal G. Simeone against", "45 goal Fermín López for", "66 goal Fermín López for",
    ]);
    expect(away.barca?.starters.map((player) => player.name)).toContain("Lamine Yamal");
  });

  it("credits an own goal to the side it counted for, and builds the teams when no lineup came", async () => {
    const { room } = await details("1336398419");
    expect(goals(room)).toContain("36 own-goal Asier Villalibre for");
    expect(goals(room)).toHaveLength(9);
    expect(room.events?.find((event) => event.kind === "missed-penalty")?.player).toBe("Lamine Yamal");
    expect(room.barca?.starters).toHaveLength(11);
    expect(room.barca?.formation).toBeNull();
    expect(room.barca?.starters.every((player) => player.pitch === null)).toBe(true);
  });

  it("drops the events rather than show goals that do not add up to the score", async () => {
    const { room, warnings } = await details("1336492029", (path, body) => {
      if (path.startsWith("/matches/")) (body as { events: unknown[] }[])[0]!.events.shift();
      return body;
    });
    expect(room.events).toBeNull();
    expect(warnings).toEqual(["Highlightly match 1336492029: goals do not add up to 3 - 0"]);
    expect(room.barca?.starters).toHaveLength(11);
  });

  it("never counts a cup shoot-out's kicks as goals", async () => {
    const { room, warnings } = await details("1336492029", (path, body) => {
      if (path.startsWith("/matches/")) {
        const events = (body as { events: { type: string; time: string }[] }[])[0]!.events;
        const scored = events.find((event) => event.type === "Goal")!;
        events.push(...["120", "120"].map((time) => ({ ...scored, type: "Penalty", time })));
      }
      return body;
    });
    expect(room.events).toBeNull();
    expect(warnings).toHaveLength(1);
  });

  it("reads youth players Highlightly has no id for, without mixing them up", async () => {
    const { room } = await details("1336492029", (path, body) => {
      if (path.startsWith("/lineups/")) {
        for (const player of (body as { awayTeam: { substitutes: { id: number | null }[] } }).awayTeam.substitutes) player.id = null;
      }
      if (path.startsWith("/matches/")) {
        for (const event of (body as { events: { type: string; playerId: number | null }[] }[])[0]!.events) {
          if (event.type === "Substitution") event.playerId = null;
        }
      }
      return body;
    });
    expect(room.opponent?.bench).toHaveLength(12);
    expect(room.opponent?.bench.every((player) => player.subbedOffAt === null)).toBe(true);
  });

  it("has no room for an upcoming match until the teams are named", async () => {
    const { fetchReply, calls } = replay((_path, body) => {
      const sheet = body as Record<"homeTeam" | "awayTeam", { initialLineup: unknown[] }>;
      sheet.homeTeam.initialLineup = [];
      return body;
    });
    const provider = createHighlightlyProvider(fetchReply);
    expect(await provider.getMatchRoom({ externalId: "1336492029", played: false, barcaNames: [] }, [])).toBeNull();
    expect(calls).toEqual(["/lineups/1336492029"]);
  });

  it("fails clearly when the reply changes shape", async () => {
    await expect(details("1336492029", () => ({ something: "else" }))).rejects.toThrow("Unrecognised response shape");
  });
});

describe("roomNeeded", () => {
  const kickoff = new Date("2026-12-19T20:00:00Z");
  const at = (time: string) => new Date(`2026-12-${time}:00Z`);
  it.each([
    ["long before kick-off", "19T15:00", null, null],
    ["an hour before kick-off", "19T19:00", null, "lineup"],
    ["once the lineup is saved", "19T19:15", "19T19:00", null],
    ["during the match", "19T21:00", "19T19:00", null],
    ["after full time", "19T22:15", "19T19:00", "full"],
    ["right after that", "19T22:30", "19T22:15", null],
    ["once more when the numbers are final", "20T02:30", "19T22:15", "full"],
    ["never again after that", "21T10:00", "20T02:30", null],
    ["a match missed altogether", "21T10:00", null, "full"],
  ])("%s", (_name, now, savedAt, expected) => {
    expect(roomNeeded(kickoff, savedAt ? at(savedAt) : null, at(now))).toBe(expected);
  });
});

describe("runMatchDetails", () => {
  let pg: PGlite;
  let database: Database;
  const scope = { provider: "football-data", teamExternalId: "81", season: 2026 };
  // The recorded fixtures stop in November; this is the morning after Atlético away.
  const now = new Date("2026-11-09T09:00:00Z");

  beforeEach(async () => {
    ({ pg, database } = await createIngestedDatabase());
  }, 30_000);
  afterEach(async () => {
    await pg.close();
  });

  const run = (fetchReply: FetchHighlightly, maxMatches = 1) =>
    runMatchDetails({ database, provider: createHighlightlyProvider(fetchReply), scope, now, maxMatches });

  it("saves the latest match on our fixture, says where it came from, then has nothing left to ask", async () => {
    const { fetchReply, calls } = replay();
    const result = await run(fetchReply);
    expect(result).toMatchObject({ status: "success", saved: [{ externalId: "1336447777" }] });
    expect(calls).toHaveLength(5);

    const fixture = (await getSeasonMatches(database, scope)).find((match) => match.id === result.saved[0]?.fixtureId);
    expect(fixture?.opponent?.name).toContain("Atl");
    const room = await getMatchRoom(database, fixture!.id);
    expect(room?.source).toBe("highlightly");
    expect(room?.stats?.barca.xg).toBeGreaterThan(0);
    // Named as our squad names him, though Highlightly only sends "Fermín".
    expect(room?.barca?.starters.map((player) => player.name)).toContain("Fermín López");
  });

  it("hands Insights only this provider's rooms that hold a played match's numbers", async () => {
    await run(replay().fetchReply);
    const matches = await getSeasonMatches(database, scope);
    const ids = matches.map((match) => match.id);
    const played = await getPlayedRooms(database, "highlightly", ids, 5);
    expect(played.size).toBe(1);
    const [fixtureId, room] = [...played][0]!;
    expect(room.stats?.opponent.xg).toBeGreaterThan(0);
    // A room with only a lineup, and one from another provider: neither is a played match's numbers.
    const others = ids.filter((id) => id !== fixtureId);
    await saveMatchRoom(database, { fixtureId: others[0]!, provider: "highlightly", externalId: "x", details: { ...room, stats: null } });
    await saveMatchRoom(database, { fixtureId: others[1]!, provider: "fotmob", externalId: "y", details: room });
    expect([...(await getPlayedRooms(database, "highlightly", ids, 5)).keys()]).toEqual([fixtureId]);
    expect((await getPlayedRooms(database, "highlightly", [], 5)).size).toBe(0);
  });

  it("keeps the last calls of the day for lineups instead of old matches", async () => {
    const { fetchReply, calls } = replay();
    const nearlyOut: FetchHighlightly = async (...args) => ({ ...(await fetchReply(...args)), requestsLeft: 10 });
    const result = await run(nearlyOut);
    expect(result.saved).toEqual([]);
    expect(result.warnings).toEqual(["Stopped with 10 requests left today"]);
    expect(calls).toHaveLength(2);
  });

  it("reports a failure without writing anything", async () => {
    const result = await run(async () => {
      throw new Error("Highlightly is down");
    });
    expect(result).toMatchObject({ status: "failed", error: "Highlightly is down", saved: [] });
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from match_rooms");
    expect(rows[0]?.n).toBe(0);
  });
});
