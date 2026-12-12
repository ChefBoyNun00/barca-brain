import { describe, expect, it } from "vitest";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import type { NewsArticle } from "@/domain/news";
import {
  attachWriteups,
  facesOf,
  firstReportOf,
  groupStories,
  rivalsIn,
  standfirstFor,
  standOf,
  twoCitiesOf,
} from "@/features/news/stories";
import { newSince } from "@/features/news/visit";

const now = new Date("2026-12-11T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

const make = (id: string, fields: Partial<NewsArticle> = {}): NewsArticle => ({
  id,
  url: `https://x.test/${id}`,
  outlet: id,
  pressSide: "barcelona",
  titleOriginal: id,
  snippetOriginal: null,
  publishedAt: hoursAgo(1),
  titleEn: id,
  summaryEn: null,
  titleHe: null,
  summaryHe: null,
  category: "club",
  certainty: "news",
  topic: "story",
  playerNames: [],
  language: "es",
  scoopBy: null,
  imageUrl: null,
  ...fields,
});

const stories = (articles: NewsArticle[]) => attachWriteups(groupStories(articles), []);

describe("the stand", () => {
  it("holds up one card per outlet, grouped by press side", () => {
    const [story] = stories([
      make("marca", { pressSide: "madrid" }),
      make("sport"),
      make("bbc", { pressSide: "english" }),
      make("md"),
      make("again", { outlet: "md" }),
    ]);
    expect(standOf(story!)).toEqual(["barcelona", "barcelona", "english", "madrid"]);
  });

  it("shows outlets it only knows the number of as cards without a colour", () => {
    const [story] = stories([make("sport")]);
    expect(standOf({ ...story!, outletCount: 3 })).toEqual(["barcelona", null, null]);
  });
});

describe("who reported it first", () => {
  it("names the earliest report", () => {
    const [story] = stories([
      make("late", { publishedAt: hoursAgo(1) }),
      make("early", { publishedAt: hoursAgo(9) }),
    ]);
    expect(firstReportOf(story!)?.outlet).toBe("early");
  });

  it("says nothing when only one outlet has the story", () => {
    const [story] = stories([make("only")]);
    expect(firstReportOf(story!)).toBeNull();
  });
});

describe("one story, two cities", () => {
  const ranked = stories([
    make("md", { titleEn: "Barça rise", titleHe: null }),
    make("as", { titleEn: "Barça slip", titleHe: "עברית", pressSide: "madrid" }),
  ]);

  it("pairs the two cities' headlines in the reader's language", () => {
    expect(twoCitiesOf(ranked, "en")).toMatchObject({
      barcelona: { outlet: "md", headline: "Barça rise" },
      madrid: { outlet: "as", headline: "Barça slip" },
    });
  });

  it("never shows a Hebrew reader an English headline: without both in Hebrew there is no pair", () => {
    expect(twoCitiesOf(ranked, "he")).toBeNull();
  });
});

describe("players in the news", () => {
  const photo = { url: "https://x.test/p.jpg" } as SquadPlayer["photo"];
  const player = (name: string, withPhoto = true) =>
    ({ id: name, name, photo: withPhoto ? photo : null }) as SquadPlayer;

  it("gives each player a story of his own and never repeats a headline", () => {
    const ranked = stories([
      make("a", { topic: "both", playerNames: ["Balde", "Martín"] }),
      make("b", { topic: "pedri", playerNames: ["Pedri"] }),
    ]);
    const faces = facesOf(ranked, [player("Balde"), player("Martín"), player("Pedri")], 8);
    expect(faces.map((face) => face.player.name)).toEqual(["Balde", "Pedri"]);
  });

  it("leaves out players without a photo", () => {
    const ranked = stories([make("a", { playerNames: ["Balde"] })]);
    expect(facesOf(ranked, [player("Balde", false)], 8)).toEqual([]);
  });
});

describe("the rival's crest", () => {
  const row = (name: string, isBarca = false) =>
    ({ teamId: name, name, isBarca, logoUrl: `https://x.test/${name}.png` }) as LeagueRow;
  const table = [row("Barça", true), row("Málaga"), row("Real Betis")];

  it("finds a league club named in the headline, accents or not, and never Barça itself", () => {
    const [story] = stories([make("a", { titleEn: "Malaga sack coach before Barça visit" })]);
    expect(rivalsIn(story!, table).map((club) => club.name)).toEqual(["Málaga"]);
  });

  it("finds nothing in part of a word", () => {
    const [story] = stories([make("a", { titleEn: "Malagan singer loves Barça" })]);
    expect(rivalsIn(story!, table)).toEqual([]);
  });
});

describe("new since the last visit", () => {
  const at = now.getTime();
  const minutes = (count: number) => at - count * 60_000;

  it("marks nothing on a first visit, or when what was saved makes no sense", () => {
    expect(newSince(null, at)).toBeNull();
    expect(newSince("nonsense", at)).toBeNull();
  });

  it("counts from when the reader was last seen", () => {
    expect(newSince(`0,${minutes(300)}`, at)).toBe(minutes(300));
  });

  it("keeps the same marks on a reload minutes later", () => {
    expect(newSince(`${minutes(300)},${minutes(2)}`, at)).toBe(minutes(300));
    expect(newSince(`0,${minutes(2)}`, at)).toBeNull();
  });
});

describe("the summary under a headline", () => {
  it("never gives a Hebrew reader the English one while the Hebrew is still being written", () => {
    const [story] = stories([make("sport", { summaryEn: "Barça travel to Málaga." })]);
    expect(standfirstFor(story!, "he")).toBe("");
    expect(standfirstFor(story!, "en")).toBe("Barça travel to Málaga.");
  });
});
