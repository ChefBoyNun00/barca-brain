import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import { applyLive, type LiveRow } from "@/domain/live";
import { roomToShow } from "@/features/match-room/room-to-show";
import type { Database } from "@/server/db/client";
import { getSeasonMatches } from "@/server/db/queries/home";
import { getLiveRoom } from "@/server/db/queries/live";
import { saveSubscription } from "@/server/db/queries/push-subscriptions";
import { matchToFollow, minutesToNextCheck, runLiveMatch } from "@/server/live/run-live-match";
import { syncCups } from "@/server/live/sync-cups";
import type { FetchHighlightly } from "@/server/providers/highlightly/client";
import { createHighlightlyProvider } from "@/server/providers/highlightly/provider";
import type { AlertMessage } from "@/server/push/alert-text";
import { runAlerts } from "@/server/push/send-alerts";
import { createIngestedDatabase } from "./helpers/ingested-database";

const recorded = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/highlightly/${name}.json`, "utf8"));
const scope = { provider: "football-data", teamExternalId: "81", season: 2026 };
const MINUTE = 60_000;

type Raw = {
  events: { time: string; type: string }[];
  state: { description: string; clock: number | null; score: { current: string | null } };
};

/** The recorded Atlético 1-2 Barça, as the feed would have told it `played` minutes after kick-off. */
function asOf(played: number): Raw {
  const [match] = structuredClone(recorded("atletico-away-match")) as Raw[];
  if (!match) throw new Error("No recording");
  // Real time: 45 minutes, a 15-minute break, then the second half.
  const [state, clock] =
    played < 0 ? ["Not started", null]
    : played < 47 ? ["First half", Math.min(played, 45)]
    : played < 62 ? ["Half time", 45]
    : played < 110 ? ["Second half", Math.min(played - 17, 90)]
    : ["Finished", 90];
  const minute = clock as number | null;
  match.events = match.events.filter((event) => minute !== null && parseInt(event.time) <= minute);
  const goals = [10, 45, 66].filter((goal) => minute !== null && goal <= minute);
  match.state = {
    description: state as string,
    clock: minute,
    score: { current: minute === null ? null : `${goals.includes(10) ? 1 : 0} - ${goals.filter((goal) => goal !== 10).length}` },
  };
  return match;
}

describe("applyLive", () => {
  const now = new Date("2027-01-02T21:00:00Z");
  const match: SeasonMatch = {
    id: "m1", kickoffAt: new Date("2027-01-02T20:00:00Z"), status: "scheduled", competition: "Primera Division",
    isLeague: true, round: null, opponent: null, isHome: false, goalsFor: null, goalsAgainst: null, halfTimeFor: null, halfTimeAgainst: null,
  };
  const row: LiveRow = { phase: "second-half", minute: 50, goalsFor: 1, goalsAgainst: 0, lastGoal: null, updatedAt: now };

  it("shows a live score without ever counting it as a result", () => {
    const live = applyLive(match, row, now);
    expect(live).toMatchObject({ status: "live", goalsFor: null, goalsAgainst: null, live: { minute: 50, goalsFor: 1 } });
  });
  it("drops a score that stopped updating", () => {
    expect(applyLive(match, { ...row, updatedAt: new Date(now.getTime() - 16 * MINUTE) }, now)).toBe(match);
  });
  it("uses the final score until the main source has its own, which then wins", () => {
    const final = { ...row, phase: "finished" as const, goalsFor: 2 };
    expect(applyLive(match, final, new Date("2027-02-01T00:00:00Z"))).toMatchObject({ status: "finished", goalsFor: 2, goalsAgainst: 0 });
    const official = { ...match, status: "finished" as const, goalsFor: 3, goalsAgainst: 0 };
    expect(applyLive(official, final, now)).toBe(official);
  });
  it("shows no score for a match called off or not started", () => {
    expect(applyLive(match, { ...row, phase: "called-off" }, now)).toBe(match);
    expect(applyLive(match, { ...row, phase: "not-started" }, now)).toBe(match);
  });
});

describe("pace of the checks", () => {
  it("is every two minutes with a full day of requests, and slower at half-time", () => {
    expect(minutesToNextCheck({ phase: "first-half", played: 5, requestsLeft: 90 })).toBe(2);
    expect(minutesToNextCheck({ phase: "half-time", played: 50, requestsLeft: 70 })).toBe(4);
  });
  it("stretches so the requests last to the final whistle", () => {
    expect(minutesToNextCheck({ phase: "first-half", played: 5, requestsLeft: 38 })).toBe(4);
    expect(minutesToNextCheck({ phase: "second-half", played: 80, requestsLeft: 5 })).toBe(10);
  });
});

describe("a match followed from start to finish", () => {
  let pg: PGlite;
  let database: Database;
  const kickoff = new Date("2026-11-08T20:00:00Z");
  let clock: Date;
  let calls: string[];
  let left: number;
  let sent: { at: number; message: AlertMessage }[];
  const played = () => (clock.getTime() - kickoff.getTime()) / MINUTE;

  beforeEach(async () => {
    ({ pg, database } = await createIngestedDatabase());
    // The recorded ingest may already know the result: put the match back to "still to come".
    const match = (await getSeasonMatches(database, scope)).find((one) => one.kickoffAt.getTime() === kickoff.getTime());
    await pg.query(
      "update fixtures set status = 'scheduled', home_goals = null, away_goals = null, home_goals_ht = null, away_goals_ht = null where id = $1",
      [match!.id],
    );
    await saveSubscription(database, { endpoint: "https://fcm.googleapis.com/fcm/send/1", p256dh: "BNcRdreALRFXTkOO", auth: "tBHItJI5svbpez7K", language: "en" });
    clock = new Date(kickoff.getTime() - 70 * MINUTE);
    calls = [];
    left = 100;
    sent = [];
  }, 30_000);
  afterEach(async () => {
    await pg.close();
  });

  const feed = (edit: (path: string, body: unknown) => unknown = (_path, body) => body): FetchHighlightly => async (path, params) => {
    calls.push(path);
    left -= 1;
    if (path === "/matches") {
      return { body: recorded(`list-${"homeTeamId" in params ? "home" : "away"}`), requestsLeft: left };
    }
    const body = path.startsWith("/lineups/") ? structuredClone(recorded("atletico-away-lineups")) : [asOf(played())];
    if (path.startsWith("/lineups/") && played() < -25) {
      for (const side of Object.values(body as Record<string, { initialLineup: unknown[] }>)) side.initialLineup = [];
    }
    return { body: edit(path, body), requestsLeft: left };
  };

  const follow = (fetchReply: FetchHighlightly, onStep: () => Promise<void> = async () => {}) =>
    runLiveMatch({
      database,
      provider: createHighlightlyProvider(fetchReply),
      scope,
      now: () => clock,
      sleep: async (ms) => {
        await onStep();
        clock = new Date(clock.getTime() + ms);
      },
      sendAlerts: async () => {
        const matches = await getSeasonMatches(database, scope, clock);
        const lineupsOut = new Set((await pg.query<{ fixture_id: string }>("select fixture_id from match_rooms")).rows.map((row) => row.fixture_id));
        await runAlerts({
          db: database, matches, now: clock, lineupsOut,
          send: async (_subscription, message) => {
            sent.push({ at: Math.round(played()), message });
            return "sent";
          },
        });
      },
    });

  it("keeps the score, tells fans once about each thing, and fits the free 100 requests", async () => {
    const seen = new Map<string, string>();
    const result = await follow(feed(), async () => {
      const match = (await getSeasonMatches(database, scope, clock)).find((one) => one.kickoffAt.getTime() === kickoff.getTime());
      if (!match?.live) return;
      seen.set(match.live.phase, `${match.live.goalsFor}-${match.live.goalsAgainst}`);
      // Mid-match the page gets events and numbers, and nothing counts it as a result.
      const room = roomToShow(await getLiveRoom(database, match.id), match, clock);
      expect(room?.barca?.starters).toHaveLength(11);
      expect(room?.events).not.toBeNull();
      expect(match.goalsFor).toBeNull();
    });

    expect(result).toMatchObject({ status: "finished", warnings: [] });
    expect(Object.fromEntries(seen)).toEqual({ "first-half": "1-1", "half-time": "1-1", "second-half": "2-1" });
    expect(sent.map(({ message }) => [message.title, message.body.replace(/ · \d\d:\d\d$/, "")])).toEqual([
      ["Kick-off in about an hour", expect.stringContaining("Barça")],
      ["The lineups are out", expect.stringContaining("Barça")],
      ["Goal for Atleti", expect.stringMatching(/1–0 Barça · G\. Simeone 10′$/)],
      ["Goal for Barça!", expect.stringMatching(/1–1 Barça · Fermín López 45′$/)],
      ["Goal for Barça!", expect.stringMatching(/1–2 Barça · Fermín López 66′$/)],
      ["Full time", expect.stringMatching(/1–2 Barça$/)],
    ]);
    // Two for the list, a few for the lineups, then one a check. Leaves room for extra time.
    expect(calls.length).toBeLessThan(72);

    const final = (await getSeasonMatches(database, scope, clock)).find((one) => one.kickoffAt.getTime() === kickoff.getTime());
    expect(final).toMatchObject({ status: "finished", goalsFor: 2, goalsAgainst: 1 });
    expect(final?.live).toBeUndefined();
    // Started again by the timer, it finds nothing to do and asks for nothing.
    const before = calls.length;
    expect(await follow(feed())).toMatchObject({ status: "nothing-on" });
    expect(calls).toHaveLength(before);
  }, 30_000);

  it("carries on in the middle after a crash, without repeating or catching up on alerts", async () => {
    clock = new Date(kickoff.getTime() + 70 * MINUTE);
    await follow(feed());
    expect(sent.map(({ message }) => message.title)).toEqual(["Goal for Barça!", "Goal for Barça!", "Full time"]);
  }, 30_000);

  it("rides out a few failed checks, and stops when the feed is down", async () => {
    clock = new Date(kickoff.getTime() + 5 * MINUTE);
    let tries = 0;
    const shaky: FetchHighlightly = async (path, params) => {
      if (path.startsWith("/matches/") && ++tries % 3 === 0) throw new Error("HTTP 502");
      return feed()(path, params);
    };
    expect(await follow(shaky)).toMatchObject({ status: "finished" });

    clock = new Date(kickoff.getTime() + 5 * MINUTE);
    await pg.query("delete from live_matches");
    const down: FetchHighlightly = async () => {
      throw new Error("HTTP 503");
    };
    expect(await follow(down)).toMatchObject({ status: "failed", checks: 0 });
  }, 30_000);

  it("sends nothing for a goal that is taken back, and tells the next one", async () => {
    const at = (minute: number, score: string) => {
      clock = new Date(kickoff.getTime() + minute * MINUTE);
      return feed((path, body) => {
        if (!path.startsWith("/matches/")) return body;
        const [match] = body as Raw[];
        match!.events = [];
        match!.state = { description: minute > 30 ? "Finished" : "First half", clock: minute, score: { current: score } };
        return body;
      });
    };
    const titles: string[] = [];
    const matchId = matchToFollow(await getSeasonMatches(database, scope, new Date(kickoff.getTime())), kickoff)!.id;
    for (const [minute, score] of [[5, "0 - 1"], [7, "0 - 0"], [20, "1 - 0"]] as const) {
      const live = await createHighlightlyProvider(at(minute, score)).getLiveMatch({ externalId: "1336447777", barcaNames: [] }, []);
      const { saveLiveMatch } = await import("@/server/db/queries/live");
      await saveLiveMatch(database, { fixtureId: matchId, provider: "highlightly", externalId: "1336447777", live, at: clock });
      await runAlerts({
        db: database, matches: await getSeasonMatches(database, scope, clock), now: clock,
        send: async (_subscription, message) => (titles.push(message.body), "sent"),
      });
    }
    expect(titles).toHaveLength(2);
    expect(titles[0]).toContain("0–1");
    expect(titles[1]).toContain("1–0");
  }, 30_000);

  it("adds the cup matches, learns the clubs from the league, and changes no league match", async () => {
    const before = await getSeasonMatches(database, scope, clock);
    const provider = createHighlightlyProvider(feed());
    const listed = await provider.listBarcaMatches(2026);
    const sync = () => syncCups({ database, provider: "highlightly", scope, listed });
    expect((await sync()).added.sort()).toEqual(["1360113236", "1407865399", "1412565472"]);

    const after = await getSeasonMatches(database, scope, clock);
    expect(after.filter((match) => before.some((one) => one.id === match.id))).toEqual(before);
    const cups = after.filter((match) => !before.some((one) => one.id === match.id));
    expect(cups.map((match) => [match.competition, match.round, match.opponent?.name, match.isHome, match.status, match.goalsFor, match.goalsAgainst])).toEqual([
      ["Copa del Rey", null, "Zaragoza", false, "finished", 3, 0],
      ["Copa del Rey", "Last 16", "Sporting Gijón", false, "scheduled", null, null],
      ["Supercopa de España", "Semi finals", expect.stringContaining("Atl"), true, "scheduled", null, null],
    ]);
    // The same Atlético as in the league, with its crest, not a second one.
    const league = before.find((match) => match.opponent?.name === "Atleti" && match.isLeague);
    expect(cups[2]?.opponent).toEqual(league?.opponent);

    // Run again: nothing is added twice.
    expect(await sync()).toMatchObject({ added: [] });
    expect(await getSeasonMatches(database, scope, clock)).toEqual(after);
  }, 30_000);

  it("never wipes a saved cup result, and adds no match that was called off", async () => {
    const listed = await createHighlightlyProvider(feed()).listBarcaMatches(2026);
    const sync = (list: typeof listed) => syncCups({ database, provider: "highlightly", scope, listed: list });
    const calledOff = listed.map((match) => (match.externalId === "1412565472" ? { ...match, calledOff: true } : match));
    expect((await sync(calledOff)).added).not.toContain("1412565472");
    // The feed loses the score for a night.
    await sync(listed.map((match) => (match.externalId === "1407865399" ? { ...match, finished: false, homeGoals: null, awayGoals: null } : match)));
    const zaragoza = (await getSeasonMatches(database, scope, clock)).find((match) => match.opponent?.name === "Zaragoza");
    expect(zaragoza).toMatchObject({ status: "finished", goalsFor: 3, goalsAgainst: 0 });
  }, 30_000);

  it("gives every cup opponent its badge, now or later, and never replaces one we hold", async () => {
    const badge = (id: string) => `https://example.com/${id}.png`;
    const bare = await createHighlightlyProvider(feed()).listBarcaMatches(2026);
    const withBadges = bare.map((match) => ({ ...match, opponent: { ...match.opponent, logoUrl: badge(match.opponent.externalId) } }));
    const sync = (listed: typeof bare) => syncCups({ database, provider: "highlightly", scope, listed });
    const badges = async () =>
      Object.fromEntries((await getSeasonMatches(database, scope, clock)).map((match) => [match.opponent?.name, match.opponent?.logoUrl]));
    const before = await badges();

    await sync(bare);
    expect((await badges())["Sporting Gijón"]).toBeNull();
    await sync(withBadges);
    const after = await badges();
    expect(after["Sporting Gijón"]).toBe(badge("622865"));
    expect(after["Zaragoza"]).toBe(badge("623716"));
    expect(after["Atleti"]).toBe(before["Atleti"]);
  }, 30_000);

  it("fills in a cup match already added by hand instead of making a second one", async () => {
    await pg.exec(`
      with c as (insert into competitions (name, type, country) values ('Copa del Rey', 'cup', 'Spain') returning id),
           t as (insert into teams (name, short_name, logo_url) values ('Real Zaragoza', 'Zaragoza', 'https://example.com/z.png') returning id)
      insert into fixtures (competition_id, season, kickoff_at, status, home_team_id, away_team_id)
      select c.id, 2026, '2026-12-15T20:00:00Z', 'scheduled', t.id,
        (select internal_id from external_ids where entity_type = 'team' and provider = 'football-data' and external_id = '81')
      from c, t`);
    const listed = await createHighlightlyProvider(feed()).listBarcaMatches(2026);
    const result = await syncCups({ database, provider: "highlightly", scope, listed });
    expect(result.updated).toEqual(["1407865399"]);
    const zaragoza = (await getSeasonMatches(database, scope, clock)).filter((match) => match.opponent?.name === "Zaragoza");
    expect(zaragoza).toHaveLength(1);
    expect(zaragoza[0]).toMatchObject({ status: "finished", goalsFor: 3, goalsAgainst: 0, opponent: { logoUrl: "https://example.com/z.png" } });
    const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from competitions where name = 'Copa del Rey'");
    expect(rows[0]?.n).toBe(1);
  }, 30_000);
});
