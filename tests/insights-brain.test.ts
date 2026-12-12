import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CompetitionResult, CompetitionStanding } from "@/domain/brain";
import { allowedNumbers, buildPreviewBrief, keySentence, unbackedNumbers } from "@/features/insights/brain/brief";
import { buildBarcaView, buildBreakdowns, isFullBreakdown, upcomingMatches, type Breakdown } from "@/features/insights/brain/build";
import { buildMatchKeys } from "@/features/insights/brain/keys";
import { loadBrainData } from "@/features/insights/brain/load";
import { buildAllProfiles, buildProfile, halvesOf, teamMatches } from "@/features/insights/brain/profile";
import { rankTeams, strengthsOf, weakSpotsOf } from "@/features/insights/brain/ranks";
import type { PGlite } from "@electric-sql/pglite";
import type { Database } from "@/server/db/client";
import { getMatchPreviews } from "@/server/db/queries/brain";
import { hashBrief, runPreviews } from "@/server/previews/run-previews";
import { createIngestedDatabase } from "./helpers/ingested-database";
import { beatHeight, heartbeatPath, MONITOR } from "@/features/insights/brain/season-pulse";

/* ---------- A small made-up league ---------- */

const LEAGUE = "league";
let nextId = 0;
const team = (id: string) => ({ id, name: id.toUpperCase(), logoUrl: null });
function result(home: string, away: string, score: [number, number], halfTime: [number, number] | null, day: number): CompetitionResult {
  nextId += 1;
  return {
    id: `m${nextId}`,
    competitionId: LEAGUE,
    competition: "Primera Division",
    isLeague: true,
    kickoffAt: new Date(Date.UTC(2026, 8, day)),
    home: team(home),
    away: team(away),
    homeGoals: score[0],
    awayGoals: score[1],
    homeGoalsHalfTime: halfTime?.[0] ?? null,
    awayGoalsHalfTime: halfTime?.[1] ?? null,
  };
}

describe("a team's profile", () => {
  const results = [
    result("a", "b", [2, 1], [0, 1], 1), // A behind at half-time, won
    result("c", "a", [0, 0], [0, 0], 8),
    result("a", "d", [3, 0], null, 15), // no half-time score
    result("b", "c", [1, 1], [1, 0], 22), // not A's
  ];
  const standings: CompetitionStanding[] = ["b", "a", "c", "d"].map((id, index) => ({
    competitionId: LEAGUE,
    teamId: id,
    rank: index + 1,
    points: 10 - index,
    played: 3,
  }));

  it("tells each match from the team's side, oldest first", () => {
    const matches = teamMatches(results, "a", LEAGUE);
    expect(matches.map((m) => [m.isHome, m.goalsFor, m.goalsAgainst, m.outcome])).toEqual([
      [true, 2, 1, "W"],
      [false, 0, 0, "D"],
      [true, 3, 0, "W"],
    ]);
  });

  it("counts halves only from matches with a half-time score", () => {
    expect(halvesOf(teamMatches(results, "a", LEAGUE))).toEqual({
      matches: 2,
      scoredFirst: 0,
      scoredSecond: 2,
      concededFirst: 1,
      concededSecond: 0,
    });
  });

  it("never counts negative second-half goals from a source slip", () => {
    const slip = [result("a", "b", [1, 0], [2, 0], 1)];
    expect(halvesOf(teamMatches(slip, "a", LEAGUE)).scoredSecond).toBe(0);
  });

  it("records home, away, after half-time and against each half of the table", () => {
    const profile = buildProfile(results, standings, "a", LEAGUE);
    expect(profile.overall).toMatchObject({ played: 3, won: 2, drawn: 1, lost: 0, points: 7, goalsFor: 5, goalsAgainst: 1 });
    expect(profile.home.played).toBe(2);
    expect(profile.away.played).toBe(1);
    expect(profile.afterHalfTime.trailing).toMatchObject({ played: 1, won: 1 });
    expect(profile.afterHalfTime.level).toMatchObject({ played: 1, drawn: 1 });
    // B is 1st (top half), C 3rd and D 4th (bottom half).
    expect(profile.vsTopHalf).toMatchObject({ played: 1, won: 1 });
    expect(profile.vsBottomHalf).toMatchObject({ played: 2 });
    expect(profile.cleanSheets).toBe(2);
    expect(profile.failedToScore).toBe(1);
  });
});

/* ---------- Ranks ---------- */

/** Twelve teams; team tN scores N goals a match at home and concedes none. */
function ladder(): CompetitionResult[] {
  const teams = Array.from({ length: 12 }, (_, i) => `t${i + 1}`);
  const out: CompetitionResult[] = [];
  let day = 1;
  for (const home of teams) {
    const goals = Number(home.slice(1));
    for (const away of teams.slice(0, 3)) {
      if (away === home) continue;
      out.push(result(home, away, [goals % 6, 0], [0, 0], day));
      day += 1;
    }
  }
  return out;
}

describe("league ranks", () => {
  const profiles = buildAllProfiles(ladder(), [], LEAGUE);
  const ranks = rankTeams(profiles);

  it("ranks every team with enough matches, best first, sharing the better rank on a tie", () => {
    const goals = (id: string) => ranks.get(id)?.get("goalsFor");
    expect(goals("t5")?.of).toBe(12);
    // t5 and t11 both score 5 at home (11 % 6 = 5) and play the same away matches: level, so joint 1st.
    expect(goals("t5")).toMatchObject({ rank: 1, joint: true });
    expect(goals("t11")).toMatchObject({ rank: 1, joint: true });
    // t6 and t12 score nothing at home (6 % 6 = 0): the bottom two.
    expect(goals("t6")?.rank).toBe(11);
  });

  it("puts the lowest value first where fewer is better", () => {
    // Teams t1–t3 play away and concede; the rest never do, so they share 1st.
    const conceded = ranks.get("t12")?.get("goalsAgainst");
    expect(conceded?.rank).toBe(1);
    expect(conceded?.joint).toBe(true);
  });

  it("leaves out a measure with too few teams to rank", () => {
    // Nobody was ever behind at half-time: no rank for points from behind.
    expect(ranks.get("t1")?.has("fromBehind")).toBe(false);
  });

  it("calls a top-3 rank a strength and a bottom-half rank a weak spot, at most two per area", () => {
    const strengths = strengthsOf(ranks.get("t12"));
    expect(strengths.every((r) => r.rank <= 3)).toBe(true);
    expect(strengths.filter((r) => r.area === "defence").length).toBeLessThanOrEqual(2);
    const weak = weakSpotsOf(ranks.get("t1"));
    expect(weak.every((r) => r.rank > r.of / 2)).toBe(true);
  });
});

/* ---------- The real season ---------- */

describe("the brain on the recorded 2026-27 season", () => {
  let pg: PGlite;
  let database: Database;
  let breakdowns: Breakdown[];
  const scope = { provider: "football-data", teamExternalId: "81", season: 2026 };
  // The recorded fixtures list Málaga away, then Real Sociedad at home, then Espanyol away.
  const now = new Date("2026-12-11T08:00:00Z");

  beforeAll(async () => {
    ({ pg, database } = await createIngestedDatabase());
    const data = await loadBrainData(database, scope);
    if (!data) throw new Error("no data");
    breakdowns = buildBreakdowns(data, now).filter(isFullBreakdown);
  }, 60_000);

  afterAll(async () => {
    await pg.close();
  });

  it("breaks down the next three matches", () => {
    expect(breakdowns.map((b) => b.match.opponent?.name)).toEqual(["Málaga", "Real Sociedad", "Espanyol"]);
  });

  it("finds Málaga's real weaknesses, and their one goalscorer", () => {
    const malaga = breakdowns[0];
    expect(malaga?.opponent.profile.overall).toMatchObject({ played: 15, won: 0, points: 5, goalsAgainst: 34 });
    const ids = malaga?.keys.map((k) => k.id);
    expect(ids).toContain("weakAtHome");
    expect(ids).toContain("leaky");
    expect(malaga?.keys.find((k) => k.id === "dangerMan")?.vars).toMatchObject({ player: "Adrián", goals: 5, total: 13 });
  });

  it("sees Real Sociedad fade after half-time", () => {
    const sociedad = breakdowns[1];
    const fade = sociedad?.keys.find((k) => k.id === "fade" || k.id === "fadeMeetsSurge");
    expect(fade?.vars).toMatchObject({ late: 25, total: 34 });
    expect(fade?.figure).toBe("74%");
  });

  it("never shows only good news when there is a risk to show", () => {
    const espanyol = breakdowns[2];
    expect(espanyol?.keys.some((k) => k.tone === "edge")).toBe(true);
    expect(espanyol?.keys.some((k) => k.tone !== "edge")).toBe(true);
  });

  it("reads Barça's season the same way, weak spot included", async () => {
    const data = await loadBrainData(database, scope);
    const barca = data ? buildBarcaView(data) : null;
    expect(barca?.profile.overall).toMatchObject({ played: 16, won: 15, points: 45, goalsFor: 62 });
    expect(barca?.strengths[0]).toMatchObject({ key: "goalsFor", rank: 1, of: 20 });
    expect(barca?.weakSpots.map((r) => r.key)).toEqual(["cleanSheets"]);
  });

  it("writes each key as an English sentence for the brief", () => {
    const key = breakdowns[0]?.keys.find((k) => k.id === "weakAtHome");
    expect(key && keySentence(key, "Málaga")).toBe("Málaga struggle at home: won 0 of 7, 18th of 20 for home form.");
  });

  describe("Claude's previews", () => {
    const brief = () => buildPreviewBrief(breakdowns[0] as Breakdown);
    const good = {
      headline: "Málaga arrive bottom and without a home win",
      standfirst: "Barça travel to the 20th-placed side with 5 points from 15 matches.",
      body: ["They have conceded 34.", "Adrián has 5 of their 13 goals.", "Barça have lost 1 match."],
      keyFacts: ["0 wins in 7 at home", "34 goals conceded", "Adrián: 5 goals"],
    };

    it("accepts a preview whose every number is in the data", () => {
      expect(unbackedNumbers(good, allowedNumbers(brief()))).toEqual([]);
    });

    it("refuses a number the data cannot back", () => {
      const made = { ...good, keyFacts: ["They have lost 77 in a row", ...good.keyFacts.slice(1)] };
      expect(unbackedNumbers(made, allowedNumbers(brief()))).toEqual(["77"]);
    });

    it("gives the same hash for the same numbers", () => {
      expect(hashBrief(brief())).toBe(hashBrief(brief()));
    });

    it("stores a checked preview with its Hebrew, and skips it next time when nothing changed", async () => {
      let calls = 0;
      // No numbers, so it passes the check for every match, not only Málaga's.
      const plain = {
        headline: "A test headline",
        standfirst: "A test standfirst.",
        body: ["One.", "Two.", "Three."],
        keyFacts: ["One", "Two", "Three"],
      };
      const ai = {
        write: async () => {
          calls += 1;
          return plain;
        },
        toHebrew: async () => ({ ...plain, headline: "מלאגה" }),
      };
      const first = await runPreviews({ database, ai, scope, now });
      expect(first.status).toBe("success");
      expect(first.written.length).toBe(3);
      const stored = await getMatchPreviews(database, [breakdowns[0]?.match.id ?? ""]);
      expect(stored.get(breakdowns[0]?.match.id ?? "")?.he?.headline).toBe("מלאגה");

      const writes = calls;
      const second = await runPreviews({ database, ai, scope, now });
      expect(calls).toBe(writes);
      expect(second.unchanged.length).toBe(first.written.length);
    }, 30_000);

    it("throws away a preview with a made-up number and says so", async () => {
      await pg.query("delete from match_previews");
      const ai = {
        write: async () => ({ ...good, headline: "Málaga have lost 99 matches" }),
        toHebrew: async () => good,
      };
      const run = await runPreviews({ database, ai, scope, now });
      expect(run.written).toEqual([]);
      expect(run.status).toBe("failed");
      expect(run.warnings.join(" ")).toContain("99");
      expect((await pg.query("select count(*)::int as n from match_previews")).rows).toEqual([{ n: 0 }]);
    }, 30_000);
  });
});

describe("upcoming matches", () => {
  it("takes the next scheduled ones, soonest first, never a played or postponed one", () => {
    const base = {
      competition: "Primera Division",
      isLeague: true,
      round: null,
      opponent: { id: "x", name: "X", logoUrl: null },
      isHome: true,
      goalsFor: null,
      goalsAgainst: null,
      halfTimeFor: null,
      halfTimeAgainst: null,
    };
    const matches = [
      { ...base, id: "late", kickoffAt: new Date("2027-01-10"), status: "scheduled" as const },
      { ...base, id: "soon", kickoffAt: new Date("2026-12-20"), status: "scheduled" as const },
      { ...base, id: "off", kickoffAt: new Date("2026-12-15"), status: "postponed" as const },
      { ...base, id: "past", kickoffAt: new Date("2026-12-01"), status: "finished" as const },
    ];
    expect(upcomingMatches(matches, new Date("2026-12-11"), 3).map((m) => m.id)).toEqual(["soon", "late"]);
  });
});

describe("keys need enough matches", () => {
  it("says nothing about a team with fewer than three matches", () => {
    const results = [result("a", "b", [5, 0], [3, 0], 1), result("b", "a", [0, 4], [0, 1], 2)];
    const profiles = buildAllProfiles(results, [], LEAGUE);
    const [a, b] = profiles;
    if (!a || !b) throw new Error("profiles");
    expect(
      buildMatchKeys({ barca: a, opponent: b, barcaRanks: undefined, opponentRanks: undefined, barcaAtHome: true, opponentScorers: [] }),
    ).toEqual([]);
  });
});

describe("the season's heartbeat", () => {
  const beat = (outcome: "W" | "D" | "L", goalsFor: number, goalsAgainst: number) => ({ outcome, goalsFor, goalsAgainst });

  it("jumps higher the more Barça score, drops for a defeat, and flutters for a draw", () => {
    expect(beatHeight(beat("W", 5, 1))).toBeGreaterThan(beatHeight(beat("W", 1, 0)));
    expect(beatHeight(beat("W", 1, 0))).toBeGreaterThan(beatHeight(beat("D", 2, 2)));
    expect(beatHeight(beat("L", 0, 1))).toBeLessThan(0);
    expect(beatHeight(beat("L", 0, 4))).toBeLessThan(beatHeight(beat("L", 0, 1)));
  });

  it("gives every match one peak, in order, inside the monitor", () => {
    const { peaks, d } = heartbeatPath([beat("W", 9, 0), beat("L", 0, 9), beat("D", 1, 1)]);
    expect(peaks).toHaveLength(3);
    expect(peaks.map((p) => p.x)).toEqual([...peaks.map((p) => p.x)].sort((a, b) => a - b));
    for (const peak of peaks) {
      expect(peak.y).toBeGreaterThanOrEqual(0);
      expect(peak.y).toBeLessThanOrEqual(MONITOR.height);
    }
    expect(d).not.toContain("NaN");
  });
});
