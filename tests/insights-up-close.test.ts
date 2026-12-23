import { describe, expect, it } from "vitest";
import type { SeasonMatch } from "@/domain/home";
import type { LineupPlayer, MatchRoom, MatchRoomEvent } from "@/domain/match-room";
import { FORM_SLOTS, pickFormXi, playerForms } from "@/features/insights/brain/form-xi";
import { buildUpClose, scoreOf } from "@/features/insights/brain/up-close";

const player = (name: string, over: Partial<LineupPlayer> = {}): LineupPlayer => ({
  name,
  shirtNumber: null,
  isCaptain: false,
  rating: 7,
  pitch: null,
  subbedOnAt: null,
  subbedOffAt: null,
  ...over,
});
const goal = (name: string, forBarca = true, kind: MatchRoomEvent["kind"] = "goal"): MatchRoomEvent => ({
  kind,
  minute: 10,
  addedMinute: null,
  player: name,
  forBarca,
});
const stats = (xg: number | null) => ({ possession: 60, xg, shots: 10, shotsOnTarget: 5, bigChances: 2 });

const match = (id: string, day: number, over: Partial<SeasonMatch> = {}): SeasonMatch => ({
  id,
  kickoffAt: new Date(Date.UTC(2026, 11, day)),
  status: "finished",
  competition: "Primera Division",
  isLeague: true,
  round: null,
  opponent: { id: `o-${id}`, name: `Opp ${id}`, logoUrl: null },
  isHome: true,
  goalsFor: 2,
  goalsAgainst: 1,
  halfTimeFor: null,
  halfTimeAgainst: null,
  ...over,
});
const room = (over: Partial<MatchRoom> = {}, starters: LineupPlayer[] = [], bench: LineupPlayer[] = []): MatchRoom => ({
  barca: { formation: "4-3-3", coach: null, starters, bench, absences: null },
  opponent: null,
  lineupKind: "confirmed",
  events: [],
  playerOfTheMatch: null,
  stadium: null,
  referee: null,
  stats: { barca: stats(2.5), opponent: stats(0.5) },
  source: "highlightly",
  updatedAt: new Date(Date.UTC(2026, 11, 30)),
  ...over,
});

describe("the latest matches up close", () => {
  it("takes the score from the events only when our feed has none", () => {
    const events = [goal("A"), goal("B", true, "penalty-goal"), goal("C", false), goal("D", true, "own-goal"), goal("E", true, "yellow")];
    expect(scoreOf({ goalsFor: 4, goalsAgainst: 4 }, events)).toEqual({ goalsFor: 4, goalsAgainst: 4 });
    expect(scoreOf({ goalsFor: null, goalsAgainst: null }, events)).toEqual({ goalsFor: 3, goalsAgainst: 1 });
    expect(scoreOf({ goalsFor: null, goalsAgainst: null }, null)).toBeNull();
  });

  it("orders matches oldest first and adds them up", () => {
    const up = buildUpClose([match("b", 9), match("a", 5, { goalsFor: 3, goalsAgainst: 0 })], new Map([["a", room()], ["b", room()]]))!;
    expect(up.matches.map((m) => m.id)).toEqual(["a", "b"]);
    expect(up).toMatchObject({ goalsFor: 5, goalsAgainst: 1, xgFor: 5, xgAgainst: 1 });
  });

  it("leaves out a match with no expected goals, no score or no room, never inventing one", () => {
    const rooms = new Map([
      ["no-xg", room({ stats: { barca: stats(null), opponent: stats(1) } })],
      ["no-score", room({ events: null })],
    ]);
    const matches = [match("no-xg", 1), match("no-score", 2, { goalsFor: null, goalsAgainst: null }), match("no-room", 3)];
    expect(buildUpClose(matches, rooms)).toBeNull();
  });

  it("counts minutes from substitutions and red cards", () => {
    const events: MatchRoomEvent[] = [{ ...goal("Red"), kind: "red", minute: 38 }];
    const up = buildUpClose(
      [match("a", 1)],
      new Map([
        [
          "a",
          room({ events }, [player("Full"), player("Off", { subbedOffAt: 60 }), player("Red")], [
            player("On", { subbedOnAt: 70 }),
            player("Unrated", { subbedOnAt: 80, rating: null }),
          ]),
        ],
      ]),
    )!;
    const minutes = Object.fromEntries([...up.matches[0]!.ratings].map(([name, line]) => [name, line.minutes]));
    expect(minutes).toEqual({ Full: 90, Off: 60, Red: 38, On: 20 });
  });
});

describe("the in-form eleven", () => {
  const spot = (id: string) => {
    const slot = FORM_SLOTS.find((s) => s.id === id)!;
    return { x: slot.x, y: slot.y };
  };
  const eleven = FORM_SLOTS.map((slot) => player(slot.id, { pitch: spot(slot.id) }));
  const build = (teams: { starters: LineupPlayer[]; bench?: LineupPlayer[]; events?: MatchRoomEvent[] }[]) => {
    const matches = teams.map((_, i) => match(`m${i}`, i + 1));
    return buildUpClose(matches, new Map(teams.map((t, i) => [`m${i}`, room({ events: t.events ?? [] }, t.starters, t.bench)])))!.matches;
  };

  it("needs enough minutes in enough matches", () => {
    const cameo = player("cameo", { rating: 10, subbedOnAt: 80 });
    const once = player("once", { rating: 10 });
    const forms = playerForms(build([{ starters: [...eleven, once], bench: [cameo] }, { starters: eleven, bench: [cameo] }]));
    expect(forms.map((f) => f.name).sort()).toEqual([...FORM_SLOTS.map((s) => s.id)].sort());
  });

  it("averages only the matches that count, and counts goals from all of them", () => {
    const lineup = (rating: number) => [player("gk", { rating, pitch: spot("gk") })];
    const forms = playerForms(
      build([
        { starters: lineup(6) },
        { starters: lineup(8) },
        { starters: [], bench: [player("gk", { rating: 1, subbedOnAt: 85 })], events: [goal("gk")] },
      ]),
    );
    expect(forms[0]).toMatchObject({ average: 7, goals: 1 });
    expect(forms[0]?.matches).toHaveLength(2);
  });

  it("puts nobody where they have not started, and names the best player left out", () => {
    const second = player("second striker", { rating: 8, pitch: spot("st") });
    const star = eleven.map((p) => (p.name === "st" ? { ...p, rating: 9 } : p));
    const xi = pickFormXi(build([{ starters: [...star, second] }, { starters: [...star, second] }]))!;
    expect(xi.eleven.map((e) => e.player.name)).toEqual(FORM_SLOTS.map((s) => s.id));
    expect(xi.next?.name).toBe("second striker");
  });

  it("settles a tie by where each player really starts", () => {
    // Both midfielders have started once on each side, but each mostly on their own: same ratings either way.
    const swap = (id: string, a: string, b: string) => (id === a ? b : id === b ? a : id);
    const starters = (swapped: boolean) =>
      eleven.map((p) => ({ ...p, pitch: spot(swapped ? swap(p.name, "lm", "rm") : p.name) }));
    const xi = pickFormXi(build([false, true, false].map((swapped) => ({ starters: starters(swapped) }))))!;
    expect(xi.eleven.map((e) => e.player.name)).toEqual(FORM_SLOTS.map((s) => s.id));
  });

  it("weighs a big, much-rotated squad at once", () => {
    const squad = Array.from({ length: 40 }, (_, i) => i);
    const teams = [0, 1, 2, 3, 4].map((m) => ({
      starters: squad.map((i) => {
        const slot = FORM_SLOTS[i < 2 ? 0 : 1 + ((i * 3 + m * 2) % 10)]!;
        return player(`p${i}`, { rating: 6 + ((i * 7) % 30) / 10, pitch: { x: slot.x, y: slot.y } });
      }),
    }));
    const xi = pickFormXi(build(teams))!;
    expect(new Set(xi.eleven.map((e) => e.player.name)).size).toBe(FORM_SLOTS.length);
  });

  it("moves a player who can fill two places when that makes the better eleven", () => {
    // The striker has also started on the left, where the regular winger is weak.
    const teams = [spot("st"), spot("lw")].map((pitch) => ({
      starters: [
        ...eleven.map((p) => (p.name === "lw" ? { ...p, rating: 5 } : p.name === "st" ? { ...p, rating: 8 } : p)),
        player("both", { rating: 9, pitch }),
      ],
    }));
    const xi = pickFormXi(build(teams))!;
    const at = Object.fromEntries(xi.eleven.map((e) => [e.slot.id, e.player.name]));
    expect(at.st).toBe("st");
    expect(at.lw).toBe("both");
  });

  it("shows no eleven when a place has nobody", () => {
    const noKeeper = eleven.filter((p) => p.name !== "gk");
    expect(pickFormXi(build([{ starters: noKeeper }, { starters: noKeeper }]))).toBeNull();
  });
});
