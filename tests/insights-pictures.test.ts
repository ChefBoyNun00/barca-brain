import { describe, expect, it } from "vitest";
import type { SquadPlayer } from "@/domain/home";
import { crestFinder, matchPlayers, slug } from "@/features/insights/faces";
import { spreadPlayers } from "@/features/insights/pitch";

const player = (name: string): SquadPlayer => ({
  id: name,
  name,
  position: null,
  birthDate: null,
  nationality: null,
  photo: null,
  stats: [],
});

describe("matchPlayers", () => {
  const squad = [
    player("Álex Balde"),
    player("Pablo Gavira"),
    player("Eric García"),
    player("Joan García"),
    player("Pedri"),
    player("Xavi Espart"),
  ];

  it("matches FotMob's spelling of a name to the squad's", () => {
    const players = matchPlayers(["Pedri", "Alejandro Balde", "Gavi", "Eric Garcia"], squad);
    expect(players.get("Pedri")?.name).toBe("Pedri");
    expect(players.get("Alejandro Balde")?.name).toBe("Álex Balde");
    expect(players.get("Gavi")?.name).toBe("Pablo Gavira");
    expect(players.get("Eric Garcia")?.name).toBe("Eric García");
  });

  it("does not guess between two players with one surname", () => {
    expect(matchPlayers(["Marc García"], squad).has("Marc García")).toBe(false);
  });

  it("leaves out names that are not in the squad", () => {
    expect(matchPlayers(["Somebody Else"], squad).size).toBe(0);
  });
});

describe("crestFinder", () => {
  const crestOf = crestFinder([
    { name: "FC Barcelona", logoUrl: "barca.png" },
    { name: "Barça", logoUrl: "barca.png" },
    { name: "RCD Espanyol de Barcelona", logoUrl: "espanyol.png" },
    { name: "FC Bayern München", logoUrl: "bayern.png" },
    { name: "Club Atlético de Madrid", logoUrl: "atleti.png" },
    { name: "Real Madrid CF", logoUrl: "madrid.png" },
    { name: "Viking FK", logoUrl: null },
  ]);

  it("finds a club under the name FotMob uses", () => {
    expect(crestOf("Barcelona")).toBe("barca.png");
    expect(crestOf("Bayern München")).toBe("bayern.png");
    expect(crestOf("Atlético Madrid")).toBe("atleti.png");
  });

  it("returns nothing when it can't tell, or has no crest", () => {
    expect(crestOf("Madrid")).toBeNull();
    expect(crestOf("Viking")).toBeNull();
  });
});

describe("spreadPlayers", () => {
  it("moves faces apart that would cover each other, and leaves the rest alone", () => {
    const players = [
      { name: "a", average: { across: 0.5, along: 0.5 } },
      { name: "b", average: { across: 0.52, along: 0.51 } },
      { name: "far", average: { across: 0.1, along: 0.1 } },
    ];
    const [a, b, far] = spreadPlayers(players);
    const dx = ((b?.average.across ?? 0) - (a?.average.across ?? 0)) * 68;
    const dy = ((b?.average.along ?? 0) - (a?.average.along ?? 0)) * 105;
    expect(Math.hypot(dx / 7, dy / 9.5)).toBeGreaterThan(0.95);
    expect(far?.average.across).toBeCloseTo(0.1, 9);
    expect(far?.average.along).toBeCloseTo(0.1, 9);
  });
});

describe("slug", () => {
  it("makes an id from a name", () => {
    expect(slug("Frenkie de Jong")).toBe("frenkie-de-jong");
    expect(slug("Pau Cubarsí")).toBe("pau-cubarsi");
  });
});
