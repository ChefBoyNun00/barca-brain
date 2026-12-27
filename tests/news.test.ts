import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NEWS_STORIES_PER_DAY, NEWS_STYLE_SINCE, type NewsFeed } from "@/config/news";
import type { NewsArticle } from "@/domain/news";
import {
  attachWriteups,
  filterStories,
  hasStoryPage,
  headlineOf,
  isBreaking,
  keepScores,
  meterStepOf,
  newestPerOutlet,
  scoopOf,
  findPlayerStories,
  formatStoryAge,
  groupStories,
  photoOf,
  pickHero,
  topicOf,
} from "@/features/news/stories";
import {
  getLatestBriefing,
  getOutletCounts,
  getRecentArticles,
  getRecentMedia,
  getStoryPage,
  getStoryWriteups,
  searchArticles,
} from "@/server/db/queries/news";
import { TRANSLATE_NEWS_PROMPT, WRITE_BRIEFING_PROMPT } from "@/server/ai/prompts/news.v7";
import { makeDedupeKey, prepareArticles, untrustedOutlets } from "@/server/news/prepare";
import { runNews, runNewsPick, runNewsTopic, runStatus, wordsOf } from "@/server/news/run-news";
import { planMerges } from "@/server/news/same-stories";
import type { NewsAi, Translation } from "@/server/news/types";
import { mapFeedItems, toPlainText } from "@/server/providers/rss/mapper";
import { createRssProvider } from "@/server/providers/rss/provider";
import type { FeedArticle, NewsProvider } from "@/server/providers/types";
import {
  BRIEFING_TO_HEBREW_PROMPT,
  HEADLINES_TO_HEBREW_PROMPT,
  STORY_TO_HEBREW_PROMPT,
} from "@/server/ai/prompts/hebrew.v6";
import { WRITE_STORY_PROMPT as STORY_PROMPT_V5 } from "@/server/ai/prompts/stories.v5";
import { WRITE_STORY_PROMPT } from "@/server/ai/prompts/stories.v6";
import { createEmptyDatabase } from "./helpers/ingested-database";

const now = new Date();
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

const SPANISH = { format: "rss", kind: "article", language: "es" } as const;
const directFeed: NewsFeed = {
  ...SPANISH,
  id: "md",
  url: "https://x.test",
  outlet: "Mundo Deportivo",
  barcaOnly: true,
};
const googleFeed: NewsFeed = {
  ...SPANISH,
  id: "g",
  url: "https://y.test",
  outlet: null,
  barcaOnly: true,
};
const generalFeed: NewsFeed = {
  ...SPANISH,
  id: "as",
  url: "https://z.test",
  outlet: "Diario AS",
  barcaOnly: false,
};
const englishFeed: NewsFeed = {
  id: "gn-en",
  format: "rss",
  kind: "article",
  language: "en",
  url: "https://e.test",
  outlet: null,
  barcaOnly: true,
};
const videoFeed: NewsFeed = {
  id: "yt",
  format: "atom",
  kind: "video",
  language: "en",
  url: "https://v.test",
  outlet: "FC Barcelona",
  barcaOnly: true,
};
const fanFeed: NewsFeed = {
  id: "reddit",
  format: "atom",
  kind: "fan",
  language: "en",
  url: "https://r.test",
  outlet: "r/Barca",
  barcaOnly: true,
};

const YOUTUBE = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:yt="y" xmlns:media="m">
<title>FC Barcelona</title>
<entry><yt:videoId>IlfT2EkHXNg</yt:videoId><title>MATCH PREVIEW &amp; more</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=IlfT2EkHXNg"/>
<published>${hoursAgo(2).toISOString()}</published>
<media:group><media:description>Training at the Ciutat Esportiva</media:description></media:group></entry>
<entry><yt:videoId>bad id"onload=x</yt:videoId><title>Broken</title>
<link rel="alternate" href="https://www.youtube.com/watch?v=x"/><published>${hoursAgo(2).toISOString()}</published></entry>
</feed>`;

const REDDIT = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><author><name>/u/culer</name></author><title>Open Thread #45 (Nov 2026)</title>
<link href="https://www.reddit.com/r/Barca/comments/1/"/><published>${hoursAgo(3).toISOString()}</published></entry>
<entry><author><name>/u/culer</name></author><title>Flick: &quot;We focus on our players&quot;</title>
<link href="https://www.reddit.com/r/Barca/comments/2/"/><published>${hoursAgo(3).toISOString()}</published></entry>
</feed>`;

const RSS = `<?xml version="1.0"?><rss xmlns:content="x"><channel>
<item><title><![CDATA[Pedri vuelve &amp; marca]]></title><link>https://a.test/1</link>
<pubDate>${hoursAgo(1).toUTCString()}</pubDate><description>&lt;b&gt;Un gol&lt;/b&gt; decisivo</description>
<content:encoded>Texto completo que no se guarda</content:encoded></item>
<item><title>Sin fecha</title><link>https://a.test/2</link></item>
<item><title>Enlace malo</title><link>javascript:alert(1)</link><pubDate>${hoursAgo(1).toUTCString()}</pubDate></item>
</channel></rss>`;

describe("reading a feed", () => {
  it("keeps good items, as plain text, and skips broken ones", async () => {
    const provider = createRssProvider({ fetchText: async () => RSS });
    const articles = await provider.fetchFeed(directFeed);
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      url: "https://a.test/1",
      outlet: "Mundo Deportivo",
      title: "Pedri vuelve & marca",
      snippet: "Un gol decisivo",
    });
  });

  it("never keeps the full article text", async () => {
    const provider = createRssProvider({ fetchText: async () => RSS });
    expect(JSON.stringify(await provider.fetchFeed(directFeed))).not.toContain("Texto completo");
  });

  describe("the outlet's photo", () => {
    const at = hoursAgo(1).toUTCString();
    const feedWith = (extra: string) => `<?xml version="1.0"?>
<rss xmlns:media="http://search.yahoo.com/mrss/"><channel>
<item><title>Pedri vuelve</title><link>https://a.test/p</link><pubDate>${at}</pubDate>${extra}</item>
</channel></rss>`;
    const photoOf = async (extra: string) =>
      (await createRssProvider({ fetchText: async () => feedWith(extra) }).fetchFeed(directFeed))[0]
        ?.imageUrl;

    it("takes the widest Media RSS photo", async () => {
      expect(
        await photoOf(
          `<media:content url="https://img.test/small.jpg" width="140" medium="image"/>
           <media:content url="https://img.test/big.jpg" width="460" medium="image"/>`,
        ),
      ).toBe("https://img.test/big.jpg");
    });

    it("takes an image enclosure, but not an audio one", async () => {
      expect(await photoOf(`<enclosure type="image/jpeg" url="https://img.test/e.jpg"/>`)).toBe(
        "https://img.test/e.jpg",
      );
      expect(await photoOf(`<enclosure type="audio/mpeg" url="https://img.test/e.mp3"/>`)).toBeNull();
    });

    it("finds a picture inside the description, skipping tracking pixels", async () => {
      const description = `<description><![CDATA[<img src="https://secure-uk.imrworldwide.com/m?x=1"/><p>Hola</p><img src='https://img.test/d.jpg'>]]></description>`;
      expect(await photoOf(description)).toBe("https://img.test/d.jpg");
    });

    it("refuses anything that is not a web address", async () => {
      expect(await photoOf(`<media:content url="javascript:alert(1)" medium="image"/>`)).toBeNull();
      expect(await photoOf(`<media:content url="https://img.test/v.mp4" medium="video"/>`)).toBeNull();
    });
  });

  it("refuses a link that is not a web link", () => {
    const item = { title: "T", link: "javascript:alert(1)", pubDate: now.toUTCString() };
    expect(mapFeedItems([item], directFeed)).toEqual([]);
  });

  it("takes the outlet from the item, and removes it from the headline", () => {
    const item = {
      title: "Flick habla del Atleti - SPORT",
      link: "https://news.test/1",
      pubDate: now.toUTCString(),
      description: "<a href='x'>links only</a>",
      source: { "#text": "SPORT" },
    };
    expect(mapFeedItems([item], googleFeed)[0]).toMatchObject({
      outlet: "SPORT",
      title: "Flick habla del Atleti",
      snippet: null,
    });
  });

  it("fails loudly on something that is not a feed", async () => {
    const provider = createRssProvider({ fetchText: async () => "<html>nope</html>" });
    await expect(provider.fetchFeed(directFeed)).rejects.toThrow("Unrecognised");
  });

  it("strips tags and spacing, and decodes entities", () => {
    expect(toPlainText("<p>Hola   <b>Barça</b></p>")).toBe("Hola Barça");
    expect(toPlainText("Gavi&nbsp;&amp; Pedri &#8217;26 &unknown;")).toBe(
      "Gavi & Pedri ’26 &unknown;",
    );
    expect(toPlainText("&lt;b&gt;Lamine&lt;/b&gt;")).toBe("Lamine");
  });
});

const feedArticle = (changes: Partial<FeedArticle> = {}): FeedArticle => ({
  url: "https://a.test/x",
  outlet: "Mundo Deportivo",
  title: "El Barça gana",
  snippet: "Una victoria muy sufrida.",
  publishedAt: hoursAgo(2),
  ...changes,
});

describe("reading Atom feeds", () => {
  it("reads club videos, and refuses a video id that is not YouTube's shape", async () => {
    const provider = createRssProvider({ fetchText: async () => YOUTUBE });
    const videos = await provider.fetchFeed(videoFeed);
    expect(videos).toHaveLength(1);
    expect(videos[0]).toMatchObject({
      videoId: "IlfT2EkHXNg",
      title: "MATCH PREVIEW & more",
      url: "https://www.youtube.com/watch?v=IlfT2EkHXNg",
      snippet: "Training at the Ciutat Esportiva",
      outlet: "FC Barcelona",
    });
  });

  it("fails loudly on an Atom feed that is not a feed", async () => {
    const provider = createRssProvider({ fetchText: async () => "<html></html>" });
    await expect(provider.fetchFeed(videoFeed)).rejects.toThrow("Unrecognised");
  });
});

describe("choosing articles", () => {
  it("drops anything too old, so a frozen feed cannot show old news", () => {
    const stale = feedArticle({ publishedAt: hoursAgo(24 * 30) });
    expect(prepareArticles([stale], directFeed, now)).toEqual([]);
  });

  it("filters general feeds down to Barça", () => {
    const articles = [feedArticle({ title: "El Betis empata" }), feedArticle()];
    expect(prepareArticles(articles, generalFeed, now).map((a) => a.title)).toEqual([
      "El Barça gana",
    ]);
  });

  it("drops blocked outlets and labels press by city", () => {
    const articles = [feedArticle({ outlet: "Fichajes.com" }), feedArticle({ outlet: "MARCA" })];
    const kept = prepareArticles(articles, googleFeed, now);
    expect(kept).toHaveLength(1);
    expect(kept[0]?.pressSide).toBe("madrid");
  });

  it("labels English outlets, and badges scoops from named journalists", () => {
    const kept = prepareArticles(
      [
        feedArticle({ outlet: "The Athletic", title: "Barcelona agree deal, says Ornstein" }),
        feedArticle({ outlet: "Get Spanish Football News", title: "Here we go! Barça sign a striker" }),
        feedArticle({ outlet: "Get Spanish Football News", title: "Barça train ahead of Sunday" }),
      ],
      englishFeed,
      now,
    );
    expect(kept.map((article) => article.pressSide)).toEqual(["english", "english", "english"]);
    expect(kept.map((article) => article.scoopBy)).toEqual(["ornstein", "romano", null]);
    expect(kept[0]).toMatchObject({ kind: "article", language: "en" });
    const romanoSearch = { ...englishFeed, scoopBy: "romano" } as const;
    const credited = prepareArticles([feedArticle({ title: "Barça close in" })], romanoSearch, now);
    expect(credited[0]?.scoopBy).toBe("romano");
  });

  it("keeps only trusted outlets from a search, and names the ones it dropped", () => {
    const found = [
      feedArticle({ url: "https://a.test/1", outlet: "cwibc.co.id" }),
      feedArticle({ url: "https://a.test/2", outlet: "La Vanguardia" }),
      feedArticle({ url: "https://a.test/3", outlet: "懂球帝" }),
    ];
    expect(prepareArticles(found, googleFeed, now).map((a) => a.outlet)).toEqual(["La Vanguardia"]);
    expect(untrustedOutlets(found)).toEqual(["cwibc.co.id", "懂球帝"]);
    // However Google spells a trusted outlet.
    const spelt = ["Barca Universal", "EL PAÍS", "20 Minutos"].map((outlet, n) =>
      feedArticle({ url: `https://b.test/${n}`, title: `Barça ${n}`, outlet }),
    );
    expect(prepareArticles(spelt, googleFeed, now)).toHaveLength(3);
    // A feed of our own is trusted as itself.
    expect(prepareArticles([feedArticle()], directFeed, now)).toHaveLength(1);
  });

  it("drops the pinned fan threads that never change", async () => {
    const provider = createRssProvider({ fetchText: async () => REDDIT });
    const threads = prepareArticles(await provider.fetchFeed(fanFeed), fanFeed, now);
    expect(threads.map((thread) => thread.title)).toEqual(['Flick: "We focus on our players"']);
    expect(threads[0]).toMatchObject({ kind: "fan", author: "culer", scoopBy: null });
  });

  it("treats accents, case and punctuation as the same headline", () => {
    expect(makeDedupeKey("¡El BARÇA, campeón!")).toBe(makeDedupeKey("el barca campeon"));
  });
});

const translation = (id: string, changes: Partial<Translation> = {}): Translation => ({
  id,
  relevant: true,
  titleEn: "Barça win",
  summaryEn: null,
  category: "match",
  certainty: "news",
  topic: "barca-win",
  players: [],
  ...changes,
});

const writtenStory = {
  headline: "Barça win at the Metropolitano",
  standfirst: "A late goal settles it.",
  body: ["Barça won.", "Mundo Deportivo says it was deserved."],
  keyFacts: ["Final score 2-1"],
  quotes: [{ text: "We were brave", speaker: "Hansi Flick", outlet: "Mundo Deportivo" }],
  whatsNext: "The international break.",
  certainty: "news" as const,
};

const fakeAi = (changes: Partial<NewsAi> = {}): NewsAi => ({
  translate: async (articles) => articles.map((article) => translation(article.id)),
  sameStories: async () => [],
  writeBriefing: async () => ({
    headline: "A big day",
    bullets: [{ text: "Barça won.", topic: null }],
  }),
  writeStory: async () => writtenStory,
  headlinesToHebrew: async (headlines) =>
    headlines.map((headline) => ({ id: headline.id, titleHe: `כותרת: ${headline.title}`, summaryHe: null })),
  storyToHebrew: async (story) => ({ ...story, headline: `בעברית: ${story.headline}` }),
  briefingToHebrew: async (briefing) => ({ ...briefing, headline: `בעברית: ${briefing.headline}` }),
  ...changes,
});

/** Enough to write a story from, even in one report. */
const REPORT_TEXT = "Una victoria muy sufrida que deja al equipo líder en solitario. ".repeat(5);

const providerOf = (articles: FeedArticle[]): NewsProvider => ({ fetchFeed: async () => articles });
const three = [1, 2, 3].map((n) =>
  feedArticle({
    url: `https://a.test/${n}`,
    title: `Barça noticia ${n}`,
    outlet: n === 1 ? "MARCA" : "Mundo Deportivo",
    snippet: REPORT_TEXT,
  }),
);

describe("the news job", () => {
  let created: Awaited<ReturnType<typeof createEmptyDatabase>>;

  beforeAll(async () => {
    created = await createEmptyDatabase();
  }, 30_000);
  afterAll(() => created.pg.close());
  beforeEach(async () => {
    await created.pg.exec("delete from news_articles; delete from news_briefings; delete from news_stories; delete from news_story_writes;");
  });

  const run = (provider: NewsProvider, ai: NewsAi | null, feeds = [directFeed]) =>
    runNews({ db: created.database, provider, ai, feeds, now });

  it("stores headlines in Spanish when there is no API key", async () => {
    const result = await run(providerOf(three), null);
    expect(result).toMatchObject({ status: "success", translated: 0, briefing: "skipped" });
    const stored = await getRecentArticles(created.database, 10);
    expect(stored).toHaveLength(3);
    expect(stored[0]?.titleEn).toBeNull();
  });

  it("does not store a story twice, even from a different link", async () => {
    await run(providerOf(three), null);
    const repeat = three.map((article) => ({ ...article, url: `${article.url}?again` }));
    const result = await run(providerOf(repeat), null);
    expect(result.feeds[0]).toMatchObject({ found: 3, added: 0 });
  });

  it("translates, then writes a briefing", async () => {
    const result = await run(providerOf(three), fakeAi());
    expect(result).toMatchObject({ status: "success", translated: 3, briefing: "written" });
    expect((await getRecentArticles(created.database, 10))[0]?.titleEn).toBe("Barça win");
    expect(await getLatestBriefing(created.database)).toMatchObject({
      headline: "A big day",
      storyCount: 3,
    });
  });

  it("reads the most reliable outlets first, even when others are newer", async () => {
    await run(providerOf(three), null);
    await created.pg.exec(`
      with numbered as (select id, row_number() over (order by published_at desc, id) as n from news_articles)
      update news_articles a set
        outlet = (array['Barça Universal', 'SPORT', 'FC Barcelona Official Website'])[numbered.n],
        published_at = now() - make_interval(hours => numbered.n::int)
      from numbered where numbered.id = a.id`);
    const read: string[] = [];
    await run(
      providerOf([]),
      fakeAi({ translate: async (articles) => (read.push(...articles.map((a) => a.outlet)), []) }),
    );
    expect(read).toEqual(["FC Barcelona Official Website", "Barça Universal", "SPORT"]);
  });

  it("keeps the club's own site under its new name, and drops rumour and repost sites", () => {
    const names = ["FC Barcelona Official Website", "The Sun", "El Nacional.cat", "Yahoo Sports"];
    const found = names.map((outlet, n) =>
      feedArticle({ url: `https://c.test/${n}`, title: `Barça ${n}`, outlet }),
    );
    expect(prepareArticles(found, googleFeed, now).map((a) => a.outlet)).toEqual([names[0]]);
  });

  it("does not translate the same article twice", async () => {
    await run(providerOf(three), fakeAi());
    let calls = 0;
    await run(providerOf(three), fakeAi({ translate: async () => (calls++, []) }));
    expect(calls).toBe(0);
  });

  it("does not rewrite a recent briefing", async () => {
    await run(providerOf(three), fakeAi());
    expect((await run(providerOf(three), fakeAi())).briefing).toBe("not needed");
  });

  it("ignores anything the model returns outside the batch", async () => {
    const ai = fakeAi({
      translate: async () => [translation("00000000-0000-0000-0000-000000000000")],
    });
    expect((await run(providerOf(three), ai)).translated).toBe(0);
  });

  it("counts an outlet once whatever name it arrives under, and spells a player one way", async () => {
    const ai = fakeAi({
      translate: async (articles) => articles.map((a) => translation(a.id, { topic: "raphinha-100" })),
    });
    await run(providerOf(three), ai);
    await created.pg.exec(`
      with numbered as (select id, row_number() over (order by id) as n from news_articles)
      update news_articles a set title_he = 'דאגה לרפיניה',
        outlet = (array['FC Barcelona', 'FC Barcelona Website', 'SPORT'])[numbered.n]
      from numbered where numbered.id = a.id`);
    const stored = await getRecentArticles(created.database, 10);
    expect([...new Set(stored.map((article) => article.outlet))].sort()).toEqual(["FC Barcelona", "SPORT"]);
    expect(stored[0]?.titleHe).toBe("דאגה לראפיניה");
    expect(await getOutletCounts(created.database, ["raphinha-100"])).toEqual(new Map([["raphinha-100", 2]]));
  });

  it("hides articles judged off-topic", async () => {
    const ai = fakeAi({
      translate: async (articles) => articles.map((a) => translation(a.id, { relevant: false })),
    });
    await run(providerOf(three), ai);
    expect(await getRecentArticles(created.database, 10)).toEqual([]);
  });

  it("keeps a failed batch for the next run and reports it", async () => {
    const ai = fakeAi({
      translate: async () => {
        throw new Error("overloaded");
      },
    });
    const result = await run(providerOf(three), ai);
    expect(result).toMatchObject({ status: "failed", translationErrors: ["overloaded"] });
    expect((await run(providerOf(three), fakeAi())).translated).toBe(3);
  });

  it("carries on when one feed fails, and fails only when all do", async () => {
    const shaky: NewsProvider = {
      fetchFeed: async (feed) => {
        if (feed.id === "md") throw new Error("HTTP 500");
        return three;
      },
    };
    const partly = await run(shaky, null, [directFeed, generalFeed]);
    expect(partly.status).toBe("success");
    expect(partly.feeds[0]?.error).toBe("HTTP 500");
    expect((await run(shaky, null, [directFeed])).status).toBe("failed");
  });

  it("folds one story told under two labels into the bigger label, before writing it up", async () => {
    const labels = ["atleti-preview", "atleti-preview", "atleti-table-race"];
    const written: string[] = [];
    const ai = fakeAi({
      translate: async (articles) =>
        articles.map((article, index) => translation(article.id, { topic: labels[index] })),
      sameStories: async () => [["atleti-table-race", "atleti-preview", "made-up-label"]],
      writeStory: async (topic) => (written.push(topic), writtenStory),
    });
    const result = await run(providerOf(three), ai);
    expect(result).toMatchObject({ status: "success", topicsMerged: 1, topicMergeError: null });
    const topics = (await getRecentArticles(created.database, 10)).map((article) => article.topic);
    expect(topics).toEqual(["atleti-preview", "atleti-preview", "atleti-preview"]);
    expect(written).toEqual(["atleti-preview"]);
  });

  it("keeps the labels apart, and the run green, when the merge check fails", async () => {
    const ai = fakeAi({
      translate: async (articles) =>
        articles.map((article, index) => translation(article.id, { topic: `story-${index}` })),
      sameStories: async () => {
        throw new Error("overloaded");
      },
    });
    const result = await run(providerOf(three), ai);
    expect(result).toMatchObject({ status: "success", topicsMerged: 0, topicMergeError: "overloaded" });
  });

  it("removes stored articles from outlets that are not trusted", async () => {
    await created.pg.query(
      `insert into news_articles (url, dedupe_key, outlet, press_side, title_original, published_at)
       values ('https://spam.test/1', 'spam', 'cwibc.co.id', 'english', 'Barça', now())`,
    );
    const result = await run(providerOf(three), null);
    expect(result.untrustedRemoved).toBe(1);
    expect((await getRecentArticles(created.database, 10)).map((a) => a.outlet)).not.toContain(
      "cwibc.co.id",
    );
  });

  it("rewrites a story from before the writing style changed, once", async () => {
    await run(providerOf(three), fakeAi());
    await created.pg.exec("update news_stories set written_at = '2026-01-01'");
    expect((await run(providerOf(three), fakeAi())).storiesWritten).toBeGreaterThan(0);
    expect((await run(providerOf(three), fakeAi())).storiesWritten).toBe(0);
  });

  it("rewrites a story when some of its coverage is removed", async () => {
    const written: string[] = [];
    const ai = fakeAi({ writeStory: async (topic) => (written.push(topic), writtenStory) });
    await run(providerOf(three), ai);
    await created.pg.query(`update news_articles set outlet = 'cwibc.co.id' where url = 'https://a.test/2'`);
    await run(providerOf([]), ai);
    expect(written).toEqual(["barca-win", "barca-win"]);
    const { writeup } = await getStoryPage(created.database, "barca-win", 10);
    expect(writeup?.articleCount).toBe(2);
  });

  describe("a story asked for by hand", () => {
    const articles = [
      feedArticle({ url: "https://a.test/r1", title: "Raphinha renueva con el Barça" }),
      feedArticle({ url: "https://a.test/r2", title: "Raphinha firma hasta 2028" }),
      feedArticle({ url: "https://a.test/o1", title: "El Barça gana al Atlético" }),
    ];
    const ask = (ai: NewsAi, words = "Raphinha") =>
      runNewsTopic(
        { db: created.database, provider: providerOf(articles), ai, feeds: [directFeed], now },
        words,
      );

    it("sends only the articles with the words to Claude, and writes that one story in Hebrew too", async () => {
      const sent: string[] = [];
      const ai = fakeAi({
        translate: async (batch) => (
          sent.push(...batch.map((article) => article.title)),
          batch.map((article) => translation(article.id, { topic: "raphinha-renews" }))
        ),
      });
      const result = await ask(ai);
      expect(sent.sort()).toEqual(["Raphinha firma hasta 2028", "Raphinha renueva con el Barça"]);
      expect(result).toMatchObject({ status: "success", matched: 2, storiesWritten: 1, topics: ["raphinha-renews"] });
      const { writeup } = await getStoryPage(created.database, "raphinha-renews", 10);
      expect(writeup?.hebrew?.headline).toContain(writtenStory.headline);
    });

    it("costs nothing when no article has the words", async () => {
      let calls = 0;
      const ai = fakeAi({ translate: async () => (calls++, []), writeStory: async () => (calls++, writtenStory) });
      const result = await ask(ai, "Messi Miami");
      expect(result).toMatchObject({ status: "success", matched: 0, storiesWritten: 0 });
      expect(calls).toBe(0);
    });

    it("writes the story again when asked again, even with nothing new", async () => {
      const ai = fakeAi({
        translate: async (batch) => batch.map((article) => translation(article.id, { topic: "raphinha-renews" })),
      });
      await ask(ai);
      expect((await ask(ai)).storiesWritten).toBe(1);
    });

    it("treats % and _ typed in the box as plain letters, not wildcards", async () => {
      expect((await ask(fakeAi(), "%")).matched).toBe(0);
    });

    it("with no topic, reads only a few articles and writes the one biggest story", async () => {
      const reports = [
        ...articles.map((one) => ({ ...one, snippet: REPORT_TEXT })),
        feedArticle({ url: "https://b.test/r", title: "Raphinha sigue", outlet: "MARCA", snippet: REPORT_TEXT }),
        feedArticle({ url: "https://b.test/o", title: "Triunfo del Barça", outlet: "MARCA", snippet: REPORT_TEXT }),
      ];
      const ai = fakeAi({
        translate: async (batch) =>
          batch.map((article) =>
            translation(article.id, { topic: article.title.includes("Raphinha") ? "raphinha-renews" : "other-news" }),
          ),
      });
      const deps = { db: created.database, provider: providerOf(reports), ai, feeds: [directFeed], now };
      expect(await runNewsPick(deps)).toMatchObject({ status: "success", storiesWritten: 1, topics: ["raphinha-renews"] });
      // Asked again, the next story comes, not the same one.
      expect((await runNewsPick(deps)).topics).toEqual(["other-news"]);
      expect((await runNewsPick(deps)).storiesWritten).toBe(0);
    });

    it("stops writing for the day at the limit, and still reads the headlines", async () => {
      const ai = fakeAi({ translate: async (batch) => batch.map((article) => translation(article.id, { topic: "raphinha-renews" })) });
      const reports = [
        ...articles.map((one) => ({ ...one, snippet: REPORT_TEXT })),
        feedArticle({ url: "https://b.test/r", title: "Raphinha sigue", outlet: "MARCA", snippet: REPORT_TEXT }),
      ];
      const deps = { db: created.database, provider: providerOf(reports), ai, feeds: [directFeed], now };
      await created.pg.query("delete from news_story_writes");
      // One big story that keeps growing is rewritten every hour, and every rewrite costs credit.
      for (let run = 0; run < NEWS_STORIES_PER_DAY; run += 1) {
        expect(await runNewsPick(deps)).toMatchObject({ storiesWritten: 1, topics: ["raphinha-renews"] });
        await created.pg.query("update news_stories set article_count = article_count - 1");
      }
      expect(await runNewsPick(deps)).toMatchObject({ status: "success", storiesWritten: 0 });
      // A day later there is room again.
      await created.pg.query("update news_story_writes set started_at = started_at - interval '25 hours'");
      expect(await runNewsPick(deps)).toMatchObject({ storiesWritten: 1 });
      const { rows } = await created.pg.query("select 1 from news_articles where translated_at is not null");
      expect(rows.length).toBeGreaterThan(0);
    });

    it("writes the day's briefing too, in both languages, so the Today page is never left waiting", async () => {
      const deps = { db: created.database, provider: providerOf(three), ai: fakeAi(), feeds: [directFeed], now };
      expect(await runNewsPick(deps)).toMatchObject({ status: "success", briefing: "written" });
      expect(await getLatestBriefing(created.database)).toMatchObject({
        headline: "A big day",
        hebrew: { headline: "בעברית: A big day" },
      });
    });

    it("briefs on what several outlets report, biggest first, never on one outlet's lone headline", async () => {
      const report = (topic: string, outlet: string, hours: number) =>
        feedArticle({ url: `https://b.test/${topic}/${outlet}`, title: `Barça ${topic} ${outlet}`, outlet, publishedAt: hoursAgo(hours) });
      const reports = [
        report("lone-court-case", "MARCA", 1),
        report("injury", "SPORT", 2),
        report("injury", "MARCA", 3),
        ...["MARCA", "SPORT", "Diario AS", "Mundo Deportivo"].map((outlet) => report("renewal", outlet, 10)),
      ];
      const sent: (string | null)[] = [];
      const ai = fakeAi({
        translate: async (batch) => batch.map((one) => translation(one.id, { topic: one.title.split(" ")[1]! })),
        writeBriefing: async (stories) => {
          sent.push(...stories.map((story) => story.topic));
          return { headline: "A big day", bullets: [] };
        },
      });
      await runNewsPick({ db: created.database, provider: providerOf(reports), ai, feeds: [googleFeed], now });
      // Three reports are enough to tell the biggest story, and leave room for the others.
      expect(sent).toEqual(["renewal", "renewal", "renewal", "injury", "injury"]);
    });

    it.each([
      // Winter in Israel is UTC+2, summer UTC+3: the new day's briefing starts at 06:00 there in both.
      ["winter", "2026-12-23T04:26:00Z", "2026-12-24T03:23:00Z", "2026-12-24T04:23:00Z"],
      ["summer", "2027-07-01T03:26:00Z", "2027-07-02T02:23:00Z", "2027-07-02T03:23:00Z"],
    ])("writes one briefing a day, from six in the morning in Israel (%s)", async (_, written, before, after) => {
      const deps = { db: created.database, provider: providerOf(three), ai: fakeAi(), feeds: [directFeed], now };
      await runNewsPick(deps);
      await created.pg.query("update news_briefings set created_at = $1", [written]);
      const at = async (time: string) => (await runNewsPick({ ...deps, now: new Date(time) })).briefing;
      expect(await at(before)).toBe("not needed");
      expect(await at(after)).toBe("written");
    });

    it("splits what was typed into at most six lowercase words", () => {
      expect(wordsOf('  "Raphinha"  Contract, 2028 ')).toEqual(["raphinha", "contract", "2028"]);
      expect(wordsOf("a b c d e f g h")).toHaveLength(6);
    });
  });

  it("writes one full story per topic, and rewrites it only when more coverage arrives", async () => {
    const topics: string[] = [];
    const ai = fakeAi({ writeStory: async (topic) => (topics.push(topic), writtenStory) });
    const first = await run(providerOf(three), ai);
    expect(first).toMatchObject({ status: "success", storiesWritten: 1, storyErrors: [] });
    expect(topics).toEqual(["barca-win"]);

    const { writeup, articles } = await getStoryPage(created.database, "barca-win", 10);
    expect(articles).toHaveLength(3);
    expect(writeup).toMatchObject({ ...writtenStory, articleCount: 3, topic: "barca-win" });
    expect(await getStoryWriteups(created.database, ["barca-win", "missing"])).toHaveLength(1);

    expect((await run(providerOf(three), ai)).storiesWritten).toBe(0);
    const fourth = feedArticle({ url: "https://a.test/4", title: "Barça noticia 4" });
    expect((await run(providerOf([...three, fourth]), ai)).storiesWritten).toBe(1);
    expect((await getStoryPage(created.database, "barca-win", 10)).writeup?.articleCount).toBe(4);
  });

  describe("which stories are worth writing", () => {
    const report = (id: string, outlet: string, snippet: string | null, title = `Barça ${id}`) =>
      feedArticle({ url: `https://a.test/${id}`, title, outlet, snippet });
    const text = "El centrocampista ha firmado hasta 2031 y seguirá en el primer equipo. ".repeat(4);
    /** The label is the first word after "Barça" in the headline. */
    const byTitle = (written: string[]) =>
      fakeAi({
        translate: async (batch) =>
          batch.map((one) => translation(one.id, { topic: one.title.split(" ")[1]!.replace(/\d+$/, "") })),
        writeStory: async (topic) => (written.push(topic), writtenStory),
      });
    const pick = (articles: FeedArticle[], ai: NewsAi) =>
      runNewsPick({ db: created.database, provider: providerOf(articles), ai, feeds: [googleFeed], now });

    it("leaves out one outlet's story, and one with a line or less to go on", async () => {
      const written: string[] = [];
      await run(
        providerOf([
          report("alone1", "MARCA", text),
          report("alone2", "MARCA", text),
          report("thin1", "MARCA", "Ha decidido."),
          report("thin2", "SPORT", null),
          report("full1", "MARCA", text),
          report("full2", "SPORT", text),
        ]),
        byTitle(written),
        [googleFeed],
      );
      expect(written).toEqual(["full"]);
    });

    it("writes a new story before refreshing a bigger one that gained a single report", async () => {
      const written: string[] = [];
      const big = [1, 2, 3, 4].map((n) => report(`big${n}`, n % 2 ? "MARCA" : "SPORT", text));
      await pick(big, byTitle(written));
      const later = [report("big5", "SPORT", text), report("small1", "MARCA", text), report("small2", "SPORT", text)];
      await pick([...big, ...later], byTitle(written));
      await pick([...big, ...later], byTitle(written));
      expect(written).toEqual(["big", "small", "big"]);
    });
  });

  it("never writes a story for a catch-all topic", async () => {
    const ai = fakeAi({
      translate: async (articles) =>
        articles.map((article) => translation(article.id, { topic: "other" })),
    });
    expect((await run(providerOf(three), ai)).storiesWritten).toBe(0);
  });

  it("keeps the other stories when one fails, and reports it", async () => {
    const labels = new Map<string, string>();
    const reports = [1, 2, 3].flatMap((n) =>
      ["MARCA", "Mundo Deportivo"].map((outlet) => {
        const title = `Barça historia ${n} en ${outlet}`;
        labels.set(title, `story-${n}`);
        return feedArticle({ url: `https://a.test/${n}/${outlet.length}`, title, outlet, snippet: REPORT_TEXT });
      }),
    );
    const ai = fakeAi({
      translate: async (articles) =>
        articles.map((article) => translation(article.id, { topic: labels.get(article.title) })),
      writeStory: async (topic) => {
        if (topic === "story-1") throw new Error("cut off");
        return writtenStory;
      },
    });
    const result = await run(providerOf(reports), ai);
    expect(result).toMatchObject({ status: "partial", storiesWritten: 2 });
    expect(result.storyErrors).toEqual(["story-1: cut off"]);
  });

  it("stores videos and fan threads apart, and never sends them to be translated", async () => {
    const sent: string[] = [];
    const ai = fakeAi({
      translate: async (articles) => {
        sent.push(...articles.map((article) => article.title));
        return articles.map((article) => translation(article.id));
      },
    });
    const provider: NewsProvider = {
      fetchFeed: async (feed) =>
        feed.kind === "video"
          ? [feedArticle({ url: "https://v.test/1", title: "Barça training", videoId: "abcdef123" })]
          : feed.kind === "fan"
            ? [feedArticle({ url: "https://r.test/1", title: "Match thread", author: "culer" })]
            : three,
    };
    const result = await run(provider, ai, [directFeed, videoFeed, fanFeed]);
    expect(result.status).toBe("success");
    expect(sent).toHaveLength(3);
    expect(await getRecentArticles(created.database, 10)).toHaveLength(3);
    expect(await getRecentMedia(created.database, "video", 10)).toMatchObject([
      { title: "Barça training", videoId: "abcdef123", outlet: "Mundo Deportivo" },
    ]);
    expect(await getRecentMedia(created.database, "fan", 10)).toMatchObject([
      { title: "Match thread", author: "culer" },
    ]);
  });

  it("puts headlines, the story and the briefing into Hebrew after the English", async () => {
    const result = await run(providerOf(three), fakeAi());
    expect(result.status).toBe("success");
    expect(result.hebrew).toMatchObject({ headlines: 3, stories: 1, briefing: true, errors: [] });

    const [first] = await getRecentArticles(created.database, 10);
    expect(first?.titleHe).toBe("כותרת: Barça win");
    const { writeup } = await getStoryPage(created.database, "barca-win", 10);
    expect(writeup?.hebrew?.headline).toBe(`בעברית: ${writtenStory.headline}`);
    expect(writeup?.hebrew?.body).toEqual(writtenStory.body);
    expect((await getLatestBriefing(created.database))?.hebrew?.headline).toBe("בעברית: A big day");

    // Nothing left to do on the next run.
    expect((await run(providerOf(three), fakeAi())).hebrew).toMatchObject({ headlines: 0, stories: 0 });
  });

  describe("Hebrew headlines are paid for only when a reader can see them", () => {
    // Two outlets tell one story; one outlet alone has another, which is never written up.
    const lone = feedArticle({ url: "https://a.test/lone", title: "Barça cantera", outlet: "MARCA", snippet: REPORT_TEXT });
    const byTopic = (changes: Partial<NewsAi> = {}) =>
      fakeAi({
        translate: async (batch) =>
          batch.map((one) => translation(one.id, one.title.includes("cantera") ? { titleEn: "Academy", topic: "academy" } : {})),
        ...changes,
      });
    const hebrewOf = async (topic: string) =>
      (await getStoryPage(created.database, topic, 10)).articles.map((one) => one.titleHe);

    it("leaves a story with no write-up alone, until it gets one", async () => {
      await run(providerOf([...three, lone]), byTopic());
      expect(await hebrewOf("barca-win")).toEqual(Array(3).fill("כותרת: Barça win"));
      expect(await hebrewOf("academy")).toEqual([null]);

      const second = feedArticle({ url: "https://a.test/s", title: "La cantera del Barça brilla", outlet: "Mundo Deportivo", snippet: REPORT_TEXT });
      await run(providerOf([second]), byTopic());
      expect(await hebrewOf("academy")).toEqual(["כותרת: Academy", "כותרת: Academy"]);
    });

    it("includes a story today's briefing links to, even with no write-up", async () => {
      const writeBriefing = async () => ({ headline: "A big day", bullets: [{ text: "Academy news.", topic: "academy" }] });
      const writeStory = async () => {
        throw new Error("no story today");
      };
      await run(providerOf([...three, lone]), byTopic({ writeBriefing, writeStory }));
      expect(await hebrewOf("academy")).toEqual(["כותרת: Academy"]);
      expect(await hebrewOf("barca-win")).toEqual([null, null, null]);
    });
  });

  it("still finds the written stories when newer headlines have none, and drops old ones", async () => {
    await run(providerOf(three), fakeAi());
    const newer = feedArticle({ url: "https://a.test/new", title: "Barça noticia nueva", publishedAt: now });
    await run(providerOf([newer]), null);
    const listed = () => getRecentArticles(created.database, 3, null, { writtenWithinDays: 5 });
    expect((await listed()).map((article) => article.topic)).toEqual(["barca-win", "barca-win", "barca-win"]);
    await created.pg.exec("update news_articles set published_at = now() - interval '6 days'");
    expect(await listed()).toEqual([]);
  });

  it("copies Israeli outlets' own Hebrew instead of translating it", async () => {
    const israeli: NewsFeed = { ...directFeed, id: "one", language: "he", outlet: "ONE" };
    const sent: string[] = [];
    const ai = fakeAi({
      headlinesToHebrew: async (headlines) => {
        sent.push(...headlines.map((headline) => headline.title));
        return [];
      },
    });
    const hebrewItem = feedArticle({ url: "https://one.test/1", outlet: "ONE", title: "ברצלונה ניצחה", snippet: "תקציר" });
    await runNews({ db: created.database, provider: providerOf([hebrewItem]), ai, feeds: [israeli], now });
    const [stored] = await getRecentArticles(created.database, 10);
    expect(stored).toMatchObject({ titleHe: "ברצלונה ניצחה", summaryHe: "תקציר" });
    expect(sent).toEqual([]);
  });

  it("translates a rewritten story again, and keeps the English when Hebrew fails", async () => {
    await run(providerOf(three), fakeAi());
    const fourth = feedArticle({ url: "https://a.test/4", title: "Barça noticia 4" });
    const broken = fakeAi({
      writeStory: async () => ({ ...writtenStory, headline: "A newer headline" }),
      storyToHebrew: async () => {
        throw new Error("model busy");
      },
    });
    const result = await run(providerOf([...three, fourth]), broken);
    // Reported, but the run still succeeds: the English is fine and Hebrew is retried next run.
    expect(result.status).toBe("success");
    expect(result.hebrew.errors).toEqual(["barca-win: model busy"]);
    const { writeup } = await getStoryPage(created.database, "barca-win", 10);
    // The old Hebrew described the old story, so it is gone; the new English is there.
    expect(writeup).toMatchObject({ headline: "A newer headline", hebrew: null });

    expect((await run(providerOf([...three, fourth]), fakeAi())).hebrew.stories).toBe(1);
    expect((await getStoryPage(created.database, "barca-win", 10)).writeup?.hebrew?.headline).toBe(
      "בעברית: A newer headline",
    );
  });

  it("stops asking for a story's Hebrew a day after it was written, until it is rewritten", async () => {
    const asked: string[] = [];
    const refused = fakeAi({
      storyToHebrew: async (story) => {
        asked.push(story.headline);
        throw new Error("Hebrew text has Latin letters inside a word");
      },
    });
    const age = (hours: number) =>
      created.database.query(`update news_stories set written_at = now() - make_interval(hours => $1)`, [hours]);
    await run(providerOf(three), refused); // asked when written, and once more by the retry pass
    await age(23);
    await run(providerOf(three), refused);
    expect(asked).toHaveLength(3);

    await age(25);
    expect((await run(providerOf(three), refused)).hebrew.errors).toEqual([]);
    expect(asked).toHaveLength(3);

    // New coverage rewrites the story, which starts the day again.
    const fourth = feedArticle({ url: "https://a.test/4", title: "Barça noticia 4" });
    expect((await run(providerOf([...three, fourth]), fakeAi())).hebrew.stories).toBe(1);
  });

  it("searches English and Spanish, and treats % as a normal character", async () => {
    await run(providerOf(three), fakeAi());
    const search = (query: string) =>
      searchArticles(created.database, { query, days: 3, limit: 10 });
    expect(await search("barça win")).toHaveLength(3);
    expect(await search("noticia 2")).toHaveLength(1);
    expect(await search("%")).toEqual([]);
  });
});

function article(id: string, changes: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id,
    url: `https://a.test/${id}`,
    outlet: "SPORT",
    pressSide: "barcelona",
    titleOriginal: "Titular",
    snippetOriginal: null,
    publishedAt: hoursAgo(1),
    titleEn: "Headline",
    summaryEn: null,
    titleHe: null,
    summaryHe: null,
    category: "transfers",
    certainty: "rumour",
    topic: "rashford",
    playerNames: [],
    language: "es",
    scoopBy: null,
    imageUrl: null,
    ...changes,
  };
}

describe("choosing a story's photo", () => {
  const photo = (articles: NewsArticle[]) => photoOf(groupStories(articles)[0]!)?.url;

  it("skips an outlet's stand-in for the next outlet's real photo", () => {
    expect(
      photo([
        article("a", { imageUrl: "https://img.test/files/og_thumbnail/images/default.jpg" }),
        article("b", { outlet: "MARCA", imageUrl: "https://img.test/real.jpg" }),
      ]),
    ).toBe("https://img.test/real.jpg");
  });

  it("has no photo when every outlet sent a stand-in", () => {
    expect(photo([article("a", { imageUrl: "https://img.test/images/default.jpg" })])).toBeUndefined();
  });

  it("asks for the big version of a known thumbnail", () => {
    expect(photo([article("a", { imageUrl: "https://ichef.bbci.co.uk/ace/standard/240/x.jpg" })])).toBe(
      "https://ichef.bbci.co.uk/ace/standard/976/x.jpg",
    );
  });

  it("prefers this story's own photo over a file photo used on another story", () => {
    const file = "https://img.test/2026/11/stadium-1024x683.jpg";
    const stories = groupStories([
      article("a", { imageUrl: file }),
      article("b", { outlet: "MARCA", imageUrl: "https://img.test/own.jpg" }),
      article("c", { topic: "pedri", imageUrl: file }),
    ]);
    expect(photoOf(stories.find((story) => story.id === "rashford")!)?.url).toBe("https://img.test/own.jpg");
    // With nothing better, the file photo still beats no photo.
    expect(photoOf(stories.find((story) => story.id === "pedri")!)?.url).toBe(file);
  });

  it("prefers a large photo over a small one", () => {
    expect(
      photo([
        article("a", { imageUrl: "https://img.test/x.jpg?width=240" }),
        article("b", { outlet: "MARCA", imageUrl: "https://img.test/y-1024x576.jpg" }),
      ]),
    ).toBe("https://img.test/y-1024x576.jpg");
  });
});

describe("showing a story", () => {
  it("keeps a score in one piece, and leaves other dashes alone", () => {
    expect(keepScores("won 4–1 in a ten-man game")).toBe("won 4\u2060–\u20601 in a ten-man game");
    expect(keepScores("הגיע ל-100")).toBe("הגיע ל-100");
  });

  it("lists each outlet once, by its newest report", () => {
    const old = article("old", { outlet: "SPORT", publishedAt: new Date("2026-12-05T10:00:00Z") });
    const fresh = article("fresh", { outlet: "SPORT", publishedAt: new Date("2026-12-06T10:00:00Z") });
    const other = article("other", { outlet: "MARCA" });
    expect(newestPerOutlet([old, other, fresh]).map(({ id }) => id)).toEqual(["fresh", "other"]);
  });
});

describe("grouping stories", () => {
  const mixed = [
    article("a"),
    article("b", {
      outlet: "MARCA",
      pressSide: "madrid",
      certainty: "reported",
      playerNames: ["Pedri"],
    }),
    article("c", { topic: "other", category: "match", publishedAt: hoursAgo(5) }),
  ];

  it("merges one story across outlets, led by the firmest report", () => {
    const [story] = groupStories(mixed);
    expect(story?.coverage).toHaveLength(2);
    expect(story?.lead.id).toBe("b");
    expect(story?.outlets).toEqual(["SPORT", "MARCA"]);
  });

  it("names the best-known outlet first in the byline, whoever ran it first", () => {
    const [story] = groupStories([
      article("a", { outlet: "BeSoccer Livescore" }),
      article("b", { outlet: "Barça Universal" }),
      article("c", { outlet: "The Athletic" }),
    ]);
    expect(story?.outlets).toEqual(["The Athletic", "BeSoccer Livescore", "Barça Universal"]);
  });

  it("keeps untranslated articles apart", () => {
    const pending = [article("x", { topic: null }), article("y", { topic: null })];
    expect(groupStories(pending)).toHaveLength(2);
  });

  it("never merges stories on a catch-all topic", () => {
    const loose = [article("x", { topic: "other" }), article("y", { topic: "other" })];
    expect(groupStories(loose)).toHaveLength(2);
  });

  it("filters by topic, by press, and by both cities", () => {
    const stories = groupStories(mixed);
    expect(filterStories(stories, { category: "match", side: "all" })).toHaveLength(1);
    expect(filterStories(stories, { category: "all", side: "madrid" })).toHaveLength(1);
    expect(filterStories(stories, { category: "all", side: "both" })[0]?.id).toBe("rashford");
  });

  it("finds a player's stories", () => {
    expect(findPlayerStories(groupStories(mixed), "Pedri", 3)).toHaveLength(1);
    expect(findPlayerStories(groupStories(mixed), "Rodri", 3)).toEqual([]);
  });

  it("puts a story in the row for its category, or under other while untranslated", () => {
    const [transfers, match] = groupStories(mixed);
    expect(transfers && topicOf(transfers)).toBe("transfers");
    expect(match && topicOf(match)).toBe("match");
    const pending = groupStories([article("p", { category: null, topic: null })]);
    expect(pending[0] && topicOf(pending[0])).toBe("other");
  });

  it("picks the story most outlets are running as the top story", () => {
    expect(pickHero(groupStories(mixed))?.id).toBe("rashford");
    expect(pickHero([])).toBeNull();
  });

  it("attaches write-ups by topic, and prefers their headline", () => {
    const stories = attachWriteups(groupStories(mixed), [
      { ...writtenStory, topic: "rashford", articleCount: 2, writtenAt: now, hebrew: null },
    ]);
    expect(stories.map((story) => story.writeup?.headline ?? null)).toEqual([
      "Barça win at the Metropolitano",
      null,
    ]);
    expect(headlineOf(stories[0]!)).toBe("Barça win at the Metropolitano");
    expect(headlineOf(stories[1]!)).toBe("Headline");
  });

  it("gives a page only to stories grouped under a real topic", () => {
    const [grouped, catchAll] = groupStories(mixed);
    expect(hasStoryPage(grouped!)).toBe(true);
    expect(hasStoryPage(catchAll!)).toBe(false);
  });

  it("moves the deal meter from talk to report to insider to done", () => {
    const step = (changes: Partial<NewsArticle>) =>
      meterStepOf({ ...groupStories([article("x", changes)])[0]!, writeup: null });
    expect(step({ certainty: "rumour" })).toBe(1);
    expect(step({ certainty: "opinion" })).toBe(1);
    expect(step({ certainty: "reported" })).toBe(2);
    expect(step({ certainty: "reported", scoopBy: "romano" })).toBe(3);
    expect(step({ certainty: "official" })).toBe(4);
  });

  it("credits the journalist when any outlet on the story does", () => {
    const [story] = groupStories([article("a"), article("b", { scoopBy: "ornstein" })]);
    expect(scoopOf(story!)).toBe("ornstein");
  });

  it("filters to the English press, and flags fresh stories as breaking", () => {
    const stories = groupStories([
      article("a", { topic: "a", pressSide: "english" }),
      article("b", { topic: "b", publishedAt: hoursAgo(5) }),
    ]);
    expect(filterStories(stories, { category: "all", side: "english" })).toHaveLength(1);
    expect(stories.map((story) => isBreaking(story, now, 3))).toEqual([true, false]);
  });

  it("says how old a story is", () => {
    expect(formatStoryAge(hoursAgo(0), now)).toBe("1m ago");
    expect(formatStoryAge(hoursAgo(3), now)).toBe("3h ago");
    expect(formatStoryAge(hoursAgo(50), now)).toBe("2d ago");
  });
});

describe("the writing style", () => {
  it("starts in the past, or every run would rewrite every story", () => {
    expect(NEWS_STYLE_SINCE.getTime()).toBeLessThan(Date.now());
  });

  it("really replaces the rules that asked for an outlet's name in the text", () => {
    // news.v4 edits v3 by replacing phrases: if v3's words ever differ, the replace does nothing.
    expect(TRANSLATE_NEWS_PROMPT).toContain('Never write "according to"');
    expect(TRANSLATE_NEWS_PROMPT).not.toContain("according to a report");
    expect(WRITE_BRIEFING_PROMPT).not.toContain("name that outlet");
  });
});

describe("only stories worth a reader's time", () => {
  // Both prompts edit the version before by replacing phrases, which silently does nothing if the
  // older words ever differ. So check the old rule is gone, not only that the new one is there.
  it("no longer lets a doubtful article in, and names the empty kinds to refuse", () => {
    expect(TRANSLATE_NEWS_PROMPT).not.toContain("When unsure, use true");
    expect(TRANSLATE_NEWS_PROMPT).not.toContain("anything said by or about Barça players");
    expect(TRANSLATE_NEWS_PROMPT).toContain("When unsure, use false");
    expect(TRANSLATE_NEWS_PROMPT).toContain("does not say what");
    // Rules from the versions before still stand.
    expect(TRANSLATE_NEWS_PROMPT).toContain("Barça Women");
  });

  it("asks for a short summary that says what happened, not everything ever reported", () => {
    expect(WRITE_STORY_PROMPT).not.toContain("up to six when the coverage is rich");
    expect(WRITE_STORY_PROMPT).not.toContain("it must hold everything the press has reported");
    expect(WRITE_STORY_PROMPT).toContain("two or three short paragraphs");
    expect(WRITE_STORY_PROMPT).toContain("Every sentence carries a fact from the sources");
    expect(WRITE_STORY_PROMPT).toContain("Accuracy comes before everything");
  });
});

describe("stories about accusations", () => {
  it("keeps every older rule and adds fairness on top", () => {
    expect(WRITE_STORY_PROMPT.startsWith(STORY_PROMPT_V5)).toBe(true);
    expect(WRITE_STORY_PROMPT).toContain("Say it is alleged");
    expect(WRITE_STORY_PROMPT).toContain("Leave out family members");
  });
});

describe("merging labels of one story", () => {
  const topic = (name: string, articles: number) => ({ topic: name, articles, headlines: [] });
  // Newest first, as the job reads them.
  const topics = [topic("atleti-table-race", 4), topic("atleti-preview", 28), topic("atleti-tv", 2), topic("neymar", 13)];

  it("keeps the label most articles carry, and moves the rest onto it", () => {
    expect(planMerges([["atleti-tv", "atleti-table-race", "atleti-preview"]], topics)).toEqual([
      { into: "atleti-preview", from: ["atleti-table-race", "atleti-tv"] },
    ]);
  });

  it("ignores invented labels, groups of one, and a label claimed twice", () => {
    const groups = [["neymar", "neymar-interview"], ["atleti-preview", "atleti-tv"], ["atleti-tv", "neymar"]];
    expect(planMerges(groups, topics)).toEqual([{ into: "atleti-preview", from: ["atleti-tv"] }]);
  });

  it("breaks a tie towards the newest label", () => {
    const tied = [topic("new", 3), topic("old", 3)];
    expect(planMerges([["old", "new"]], tied)).toEqual([{ into: "new", from: ["old"] }]);
  });
});

describe("the prompts", () => {
  it("leave out kick-off times, and give every name one spelling", () => {
    expect(WRITE_STORY_PROMPT).toContain("Never give a match's kick-off time");
    for (const prompt of [HEADLINES_TO_HEBREW_PROMPT, STORY_TO_HEBREW_PROMPT, BRIEFING_TO_HEBREW_PROMPT]) {
      expect(prompt).toContain("kick-off time and TV channel");
      expect(prompt).toContain("Raphinha = ראפיניה");
    }
  });
});

describe("how a news run reports itself", () => {
  const clean = {
    allFeedsFailed: false,
    translated: 5,
    translationErrors: 0,
    storiesWritten: 2,
    storyErrors: 0,
    briefing: "written" as const,
  };

  it("is green when nothing went wrong", () => {
    expect(runStatus(clean)).toBe("success");
  });

  it("stays green but partial when one batch or story fails among others", () => {
    expect(runStatus({ ...clean, translationErrors: 1 })).toBe("partial");
    expect(runStatus({ ...clean, storyErrors: 1 })).toBe("partial");
    expect(runStatus({ ...clean, briefing: "failed" })).toBe("partial");
  });

  it("is red when Claude failed every time, as with an empty credit balance", () => {
    expect(runStatus({ ...clean, translated: 0, translationErrors: 3 })).toBe("failed");
    expect(runStatus({ ...clean, storiesWritten: 0, storyErrors: 2 })).toBe("failed");
  });

  it("is red when every feed failed", () => {
    expect(runStatus({ ...clean, allFeedsFailed: true })).toBe("failed");
  });

  it("is green on a quiet run with nothing new to do", () => {
    expect(runStatus({ ...clean, translated: 0, storiesWritten: 0, briefing: "not needed" })).toBe(
      "success",
    );
  });
});
