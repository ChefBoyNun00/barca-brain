import { describe, expect, it } from "vitest";
import type { SquadPlayer } from "@/domain/home";
import { crestFinder, matchPhotos, slug } from "@/features/insights/faces";
import { spreadPlayers } from "@/features/insights/pitch";

const player = (name: string, photo: string | null): SquadPlayer => ({
  id: name,
  name,
  position: null,
  birthDate: null,
  nationality: null,
  photo: photo ? { url: photo, credit: null, license: "CC BY-SA 4.0", pageUrl: "https://commons.wikimedia.org" } : null,
  stats: [],
});

describe("matchPhotos", () => {
  const squad = [
    player("Álex Balde", "balde.jpg"),
    player("Pablo Gavira", "gavi.jpg"),
    player("Eric García", "eric.jpg"),
    player("Joan García", "joan.jpg"),
    player("Pedri", "pedri.jpg"),
    player("Xavi Espart", null),
  ];

  it("matches FotMob's spelling of a name to the squad's", () => {
    const photos = matchPhotos(["Pedri", "Alejandro Balde", "Gavi", "Eric Garcia"], squad);
    expect(photos.get("Pedri")).toBe("pedri.jpg");
    expect(photos.get("Alejandro Balde")).toBe("balde.jpg");
    expect(photos.get("Gavi")).toBe("gavi.jpg");
    expect(photos.get("Eric Garcia")).toBe("eric.jpg");
  });

  it("does not guess between two players with one surname", () => {
    expect(matchPhotos(["Marc García"], squad).has("Marc García")).toBe(false);
  });

  it("leaves out players with no free photo", () => {
    expect(matchPhotos(["Xavi Espart", "Somebody Else"], squad).size).toBe(0);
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
