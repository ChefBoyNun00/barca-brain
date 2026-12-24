import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { NewsFeed } from "@/config/news";
import {
  BRIEFING_TO_HEBREW_PROMPT,
  HEADLINES_TO_HEBREW_PROMPT,
  STORY_TO_HEBREW_PROMPT,
} from "@/server/ai/prompts/hebrew.v6";
import { getRecentArticles, getStoryWriteups } from "@/server/db/queries/news";
import { prepareArticles } from "@/server/news/prepare";
import { runNews } from "@/server/news/run-news";
import { isWomensReport, isWomensStory, nameWomen } from "@/server/news/team";
import type { NewsAi } from "@/server/news/types";
import type { FeedArticle, NewsProvider } from "@/server/providers/types";
import { createEmptyDatabase } from "./helpers/ingested-database";

const now = new Date();
const feed: NewsFeed = {
  id: "md",
  format: "rss",
  kind: "article",
  language: "es",
  url: "https://x.test",
  outlet: "Mundo Deportivo",
  barcaOnly: true,
};
const article = (n: number, changes: Partial<FeedArticle> = {}): FeedArticle => ({
  url: `https://a.test/${n}`,
  outlet: "Mundo Deportivo",
  title: `El Barça noticia ${n}`,
  snippet: "Una victoria muy sufrida.",
  publishedAt: new Date(now.getTime() - 3_600_000),
  ...changes,
});

describe("Barça's other sports", () => {
  it.each([
    "Baloncesto - Liga U22: Barça Atlètic – Real Madrid",
    "El Barça de Euroliga viaja a Belgrado",
    "Barça handball win again",
    "El Barça de hockey patines golea",
    "Barça futsal reach the final",
    "San Pablo Burgos-Barça: Con la victoria entre ceja y ceja",
    "El Burgos desafía a un Barça herido en el Coliseum",
    "El Barça visita a Unicaja",
  ])("drops %s", (title) => {
    expect(prepareArticles([article(1, { title })], feed, now)).toEqual([]);
  });

  // Headlines that reached the front page as football on 14 Dec 2026: no sport named, no summary.
  it.each([
    "¡Dain Dainja anuncia su fichaje por el Barça!",
    "Dainja también se apunta al Barça",
    "Dain Dainja confirma su fichaje por el Barça",
    "El Barça encuentra al jugador que tanto necesitaba: Dainja confirma su fichaje",
    "El Barça ata a un pívot de la G League",
    "Punter lidera al Barça en el Palau",
  ])("drops basketball that only names the player: %s", (title) => {
    expect(prepareArticles([article(1, { title, snippet: null })], feed, now)).toEqual([]);
  });

  it.each([
    "FC Barcelona News: 14 December 2026",
    "Página oficial del FC Barcelona - Barça | FCBarcelona.es",
  ])("drops a page that is not a story: %s", (title) => {
    expect(prepareArticles([article(1, { title, snippet: null })], feed, now)).toEqual([]);
  });

  it("keeps football whose words are close to basketball's", () => {
    const titles = [
      "Barcelona need a double pivot, says Flick",
      "El Barça busca un pivote para enero",
      "Gerard Martín renueva con el Barça",
      "El Barça quiere a Julián Álvarez como nuevo nueve",
    ];
    const found = titles.map((title, n) => article(n, { title }));
    expect(prepareArticles(found, feed, now)).toHaveLength(titles.length);
  });

  it("keeps football, including the women's team", () => {
    const titles = ["El Barça femenino gana en Valencia", "El Barça golea al Málaga"];
    const found = titles.map((title, n) => article(n, { title }));
    expect(prepareArticles(found, feed, now)).toHaveLength(2);
  });
});

describe("the women's team is always named", () => {
  const womens = { originalHeadline: "1-2: El Barça gana al Valencia", originalSnippet: "La Liga F Moeve", outlet: "Mundo Deportivo" };
  const mens = { originalHeadline: "El Barça golea al Málaga", originalSnippet: "La Liga", outlet: "Mundo Deportivo" };

  it("counts a story as the women's only when most of its coverage says so", () => {
    expect(isWomensStory([womens, womens, mens])).toBe(true);
    expect(isWomensStory([womens, mens, mens])).toBe(false);
    expect(isWomensStory([])).toBe(false);
  });

  it("does not take a passing word for the team", () => {
    const handbag = { originalHeadline: "Women's handbag: Yamal's look", originalSnippet: null, outlet: "GOAL" };
    expect(isWomensStory([handbag])).toBe(false);
  });

  it("does not read the Hebrew for people or breathing as the women's team", () => {
    for (const word of ["\u05d0\u05e0\u05e9\u05d9\u05dd", "\u05e0\u05e9\u05d9\u05de\u05d4"]) {
      expect(isWomensReport({ originalHeadline: word, originalSnippet: word, outlet: "ONE" })).toBe(false);
    }
  });

  it("does not label one men's report for mentioning the women in its summary", () => {
    expect(isWomensReport({ ...mens, originalSnippet: "Tras la victoria del Barça femenino..." })).toBe(false);
    expect(isWomensReport(womens)).toBe(true);
  });

  it("adds the team to a headline that does not say it", () => {
    expect(nameWomen("Barça win 2-1 at Valencia")).toBe("Barça Women: Barça win 2-1 at Valencia");
    expect(nameWomen("Barça Women win at Valencia")).toBe("Barça Women win at Valencia");
    expect(nameWomen("Barcelona Femení win at Valencia")).toBe("Barcelona Femení win at Valencia");
  });
});

describe("the news job tells the truth about what it read", () => {
  let created: Awaited<ReturnType<typeof createEmptyDatabase>>;

  beforeAll(async () => {
    created = await createEmptyDatabase();
  }, 30_000);
  afterAll(() => created.pg.close());
  beforeEach(async () => {
    await created.pg.exec("delete from news_articles; delete from news_briefings; delete from news_stories;");
  });

  const written = {
    headline: "Barça win late at Valencia",
    standfirst: "A late goal settles it.",
    body: ["Barça won."],
    keyFacts: [],
    quotes: [],
    whatsNext: null,
    certainty: "news" as const,
  };
  const ai: NewsAi = {
    translate: async (articles) =>
      articles.map((a) => ({
        id: a.id,
        relevant: true,
        titleEn: "Barça win at Valencia",
        summaryEn: null,
        category: "match" as const,
        certainty: "news" as const,
        topic: "valencia-win",
        players: [],
      })),
    sameStories: async () => [],
    writeBriefing: async () => ({ headline: "A day", bullets: [] }),
    writeStory: async () => written,
    headlinesToHebrew: async () => [],
    storyToHebrew: async (story) => story,
    briefingToHebrew: async (briefing) => briefing,
  };
  const run = (articles: FeedArticle[]) => {
    const provider: NewsProvider = { fetchFeed: async () => articles };
    return runNews({ db: created.database, provider, ai, feeds: [feed], now });
  };

  it("writes no full story from headlines alone", async () => {
    const result = await run([article(1, { snippet: null }), article(2, { snippet: null })]);
    expect(result.storiesWritten).toBe(0);
    expect(await getStoryWriteups(created.database, ["valencia-win"])).toEqual([]);
    // The reports themselves are still listed.
    expect(await getRecentArticles(created.database, 10)).toHaveLength(2);
  });

  it("names the women's team on the story and on each report", async () => {
    await run([article(1, { snippet: "Liga F Moeve. ".repeat(40) }), article(2, { outlet: "Liga F" })]);
    const [story] = await getStoryWriteups(created.database, ["valencia-win"]);
    expect(story?.headline).toBe("Barça Women: Barça win late at Valencia");
    const titles = (await getRecentArticles(created.database, 10)).map((a) => a.titleEn);
    expect(titles).toContain("Barça Women: Barça win at Valencia");
  });
});

/** The 12 December 2026 coverage that reached readers as a men's result. */
describe("the real Valencia match", () => {
  const report = (outlet: string, originalHeadline: string, originalSnippet: string | null = null) => ({
    outlet,
    originalHeadline,
    originalSnippet,
  });

  it("is recognised as the women's team", () => {
    const preview = [
      report("DAZN", "Valencia vs FC Barcelona: horario y dónde ver hoy Liga F 2026/27"),
      report("Mundo Deportivo", "Valencia - Barça, en directo"),
      report("Mundo Deportivo", "Patri y Aitana entran en la lista del Barça", "despide el año en la Liga F Moeve"),
      report("SPORT", "Dónde ver el Valencia - Barcelona de la Liga F hoy"),
      report("FC Barcelona", "El Valencia cierra la liga en 2026"),
      report("Mundo Deportivo", "Horario, canal y dónde ver por TV el Valencia - Barça femenino"),
    ];
    const result = [
      report("Liga F", "VCF FEMENINO 1-2 FC BARCELONA | RESUMEN Liga F Moeve"),
      report("Liga F", "Aitana rescues Barça *in extremis* at the Puchades"),
      report("Mundo Deportivo", "1-2: El Barça gana con sufrimiento al colista Valencia"),
    ];
    expect(isWomensStory(preview)).toBe(true);
    expect(isWomensStory(result)).toBe(true);
  });
});

describe("a big win is not written as a defeat", () => {
  it("tells every Hebrew step who may be said to have lost", () => {
    for (const prompt of [HEADLINES_TO_HEBREW_PROMPT, STORY_TO_HEBREW_PROMPT, BRIEFING_TO_HEBREW_PROMPT]) {
      expect(prompt).toContain("Never swap who won");
    }
  });
});
