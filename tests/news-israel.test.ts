import { describe, expect, it } from "vitest";
import { NEWS_EDITIONS, NEWS_FEEDS, PRESS_SIDES, type NewsFeed } from "@/config/news";
import { chooseNewsEdition, editionsInOrder } from "@/features/news/news-edition";
import {
  coverageIn,
  hebrewHeadlineOf,
  findAbroad,
  groupStories,
  heatOf,
  notYetIn,
  orderForReader,
  photoOf,
  rankByHeat,
  spinsOf,
} from "@/features/news/stories";
import type { NewsArticle } from "@/domain/news";
import type { NewsStory, Story } from "@/features/news/stories";
import { oneSpelling } from "@/config/names-he";
import { assertCleanHebrew, splitGluedEt } from "@/server/ai/news-ai";
import { makeDedupeKey, prepareArticles } from "@/server/news/prepare";
import { createRssProvider } from "@/server/providers/rss/provider";

const now = new Date();
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

const hebrewFeed: NewsFeed = {
  id: "one",
  format: "rss",
  kind: "article",
  language: "he",
  url: "https://one.test",
  outlet: "ONE",
  barcaOnly: false,
};
const podcastFeed: NewsFeed = {
  id: "pod",
  format: "rss",
  kind: "podcast",
  language: "he",
  url: "https://pod.test",
  outlet: "בארסה מאניה",
  barcaOnly: true,
};

// News feeds put a picture in <enclosure>. That must not cost the item.
const ONE = `<?xml version="1.0"?><rss><channel>
<item><title>פליק חשף: ההחלטה לגבי כוכב ברצלונה</title><link>https://one.test/1</link>
<pubDate>${daysAgo(0.1).toUTCString()}</pubDate><description>תקציר</description>
<enclosure url="https://photo.test/1.webp" type="image/webp" /></item>
<item><title>הפועל ניצחה בדרבי</title><link>https://one.test/2</link>
<pubDate>${daysAgo(0.1).toUTCString()}</pubDate></item>
</channel></rss>`;

const PODCAST = `<?xml version="1.0"?><rss><channel>
<item><title>ברצלונה חוזרת עם שישייה</title><link>https://pod.test/ep-1</link>
<pubDate>${daysAgo(10).toUTCString()}</pubDate>
<enclosure url="https://cdn.test/ep-1.mp3" type="audio/mpeg" length="1"/></item>
<item><title>פרק בלי קישור לדף</title>
<pubDate>${daysAgo(2).toUTCString()}</pubDate>
<enclosure url="https://cdn.test/ep-2.mp3" type="audio/mpeg" length="1"/></item>
<item><title>פרק ישן</title><link>https://pod.test/old</link>
<pubDate>${daysAgo(60).toUTCString()}</pubDate>
<enclosure url="https://cdn.test/old.mp3" type="audio/mpeg"/></item>
<item><title>פרק בלי שמע</title><link>https://pod.test/none</link>
<pubDate>${daysAgo(1).toUTCString()}</pubDate></item>
<item><title>שמע לא בטוח</title><link>https://pod.test/bad</link>
<pubDate>${daysAgo(1).toUTCString()}</pubDate><enclosure url="javascript:alert(1)"/></item>
</channel></rss>`;

describe("the Israeli press", () => {
  it("keeps Hebrew Barça items, files them under Israel, and survives picture enclosures", async () => {
    const provider = createRssProvider({ fetchText: async () => ONE });
    const kept = prepareArticles(await provider.fetchFeed(hebrewFeed), hebrewFeed, now);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ pressSide: "israel", language: "he", audioUrl: null });
  });

  it("files Hebrew outlets from Google News under Israel even when they are not listed", () => {
    const google: NewsFeed = { ...hebrewFeed, outlet: null, barcaOnly: true };
    const [article] = prepareArticles(
      [{ url: "https://x.test", outlet: "חדשות 12", title: "ברצלונה", snippet: null, publishedAt: now }],
      google,
      now,
    );
    expect(article?.pressSide).toBe("israel");
  });

  it("drops the machine-translated copies", () => {
    const google: NewsFeed = { ...hebrewFeed, outlet: null, barcaOnly: true };
    const spam = { url: "https://v.test", outlet: "Vietnam.vn", title: "ברצלונה", snippet: null, publishedAt: now };
    expect(prepareArticles([spam], google, now)).toEqual([]);
  });

  it("gives different Hebrew headlines different keys, so none is dropped as a repeat", () => {
    // Before the fix, both of these became "" and only the first one was ever stored.
    expect(makeDedupeKey("פליק חשף: ההחלטה לגבי כוכב ברצלונה")).not.toBe(
      makeDedupeKey("ברצלונה פנתה למנצ'סטר סיטי"),
    );
    expect(makeDedupeKey("פליק חשף: ההחלטה!")).toBe(makeDedupeKey("פליק חשף ההחלטה"));
    // Spanish and English keys are unchanged.
    expect(makeDedupeKey("¡El BARÇA, campeón!")).toBe("el barca campeon");
  });

  it("leaves out Barcelona's basketball team, which the Israeli press covers as much", () => {
    const item = (title: string) => ({ url: `https://x.test/${title}`, outlet: "ONE", title, snippet: null, publishedAt: now });
    const kept = prepareArticles(
      [
        item("צפו: ברצלונה רשמה ניצחון תשיעי ברציפות עם 83:108 על אוברדויר"),
        item("ברצלונה ביורוליג: הפסד בפריז"),
        item("ברצלונה ניצחה 1:2 את אתלטיקו"),
        item("ברצלונה נגד ריאל ב־21:00 הערב"),
      ],
      hebrewFeed,
      now,
    );
    expect(kept.map((article) => article.title)).toEqual([
      "ברצלונה ניצחה 1:2 את אתלטיקו",
      "ברצלונה נגד ריאל ב־21:00 הערב",
    ]);
  });

  it("reads Barça Mania's site, without its podcast posts or adverts", () => {
    const feed = NEWS_FEEDS.find((candidate) => candidate.id === "barcamania-site");
    expect(feed?.language).toBe("he");
    const item = (title: string) => ({ url: `https://x.test/${title}`, outlet: "בארסה מאניה", title, snippet: null, publishedAt: now });
    const kept = prepareArticles(
      [
        item("פרמין הפך את הערב: 1-2 על אתלטיקו במטרופוליטנו"),
        item("פרק 210: בארסה איתנו עם ניצחון ענק"),
        item("מדריך: איך להשיג חולצות כדורגל חדשות"),
      ],
      feed!,
      now,
    );
    expect(kept.map((article) => article.title)).toEqual(["פרמין הפך את הערב: 1-2 על אתלטיקו במטרופוליטנו"]);
    expect(kept[0]?.pressSide).toBe("israel");
  });

  it("refuses Hebrew with letters from another alphabet, but allows Latin outlet names", () => {
    expect(() => assertCleanHebrew({ body: ["מתאו מורטו, שדיבר ב־DAZN"] })).not.toThrow();
    expect(() => assertCleanHebrew({ body: ["מתאו מוретו"] })).toThrow(/another alphabet/);
    expect(() => assertCleanHebrew({ headline: "בארסה ניצחה α" })).toThrow();
  });

  it("refuses a Hebrew word with Latin letters inside it", () => {
    const bad = [
      "לapורטה", "מourinho", "ומourinho", "תומas", "לתומas", "אספART", "פermín", "קלאודia", "ההולandית",
      "נou", "הuluם", "מako", "שהansi", "אזרבייג׳ub", "אזרבייג'ub", "הרivalry", "הgala", "הderby",
      // The h of "hat-trick" turned into ה. With a hyphen or as a whole word it is only English, see below.
      "הat-trick",
      "VARים",
      "לa\u200Fpורטה",
    ];
    for (const word of bad) {
      expect(() => assertCleanHebrew({ body: [`הנה ${word} שוב`] }), word).toThrow(/inside a word/);
    }
    expect(() => assertCleanHebrew({ quotes: [{ text: "טקסט", speaker: "חואן לapורטה" }] })).toThrow('"לapורטה"');
  });

  it("allows a Hebrew prefix on a whole Latin name, and Latin names on their own", () => {
    const good = [
      "וSPORT", "כשSPORT", "ב־DAZN", "ל־DAZN", "לTUDN", "וbeIN", "הVIP", "וTransfermarkt", "וEl País", "ו־El País",
      "ב-X", "ולה־VAR", "ו-footballmuse", "ה-hat-trick", "hat-trick", "FK-ברצלונה", "Mundo Deportivo", "ב־Betevé",
      "ו\u200FSPORT", "ה\"Athletic\"", "ב'la Caixa'", "ג׳ורדי", "ז'ול קונדה", "עד גיל U17",
    ];
    for (const words of good) {
      expect(() => assertCleanHebrew({ body: [`הנה ${words} שוב`] }), words).not.toThrow();
    }
    // A line break before a Hebrew word is not a Latin letter.
    expect(() => assertCleanHebrew({ body: ["שורה\nהמשך\tועוד"], whatsNext: null })).not.toThrow();
  });

  it("puts back a space the model dropped after את, and leaves real words alone", () => {
    expect(splitGluedEt({ body: ["גאבי פתח אתשער המשחק", "ז׳סוס מוביל אתההתקפה"], whatsNext: null })).toEqual({
      body: ["גאבי פתח את שער המשחק", "ז׳סוס מוביל את ההתקפה"],
      whatsNext: null,
    });
    const fine = "אתלטיקו ואתלטיק, אתר, אתרים, אתרי, אתגר, אתמול, אתכם, אתם, אתה, שאתלטיקו, את השער";
    expect(splitGluedEt(fine)).toBe(fine);
  });

  it("spells Orian Goren and others as the Israeli press does", () => {
    expect(oneSpelling("אוריאן גורן מבארסה אטלטיק מול גוורדיול והאולנד")).toBe(
      "אוריין גורן מבארסה אתלטיק מול גווארדיול והולאנד",
    );
  });

  it("asks Google News in Hebrew with the current language code", () => {
    const google = NEWS_FEEDS.find((feed) => feed.id === "google-news-he");
    expect(google?.url).toContain("hl=he");
    expect(google?.url).not.toContain("iw");
  });

  it("has Israeli article feeds and podcasts configured", () => {
    const hebrew = NEWS_FEEDS.filter((feed) => feed.language === "he");
    expect(hebrew.some((feed) => feed.kind === "article")).toBe(true);
    expect(hebrew.filter((feed) => feed.kind === "podcast").length).toBeGreaterThanOrEqual(2);
  });
});

describe("podcasts", () => {
  it("reads episodes with their audio, for three weeks, and only safe audio links", async () => {
    const provider = createRssProvider({ fetchText: async () => PODCAST });
    const kept = prepareArticles(await provider.fetchFeed(podcastFeed), podcastFeed, now);
    expect(kept.map((episode) => [episode.url, episode.audioUrl])).toEqual([
      ["https://pod.test/ep-1", "https://cdn.test/ep-1.mp3"],
      // No page of its own, so it links to the audio.
      ["https://cdn.test/ep-2.mp3", "https://cdn.test/ep-2.mp3"],
    ]);
    expect(kept.every((episode) => episode.kind === "podcast" && episode.pressSide === "israel")).toBe(true);
  });
});

describe("choosing an edition", () => {
  it("opens on Israel's news in Hebrew and the world's in English", () => {
    expect(chooseNewsEdition(undefined, "he")).toBe("israel");
    expect(chooseNewsEdition(undefined, "en")).toBe("world");
  });

  it("follows the address when it names an edition, and ignores anything else in it", () => {
    expect(chooseNewsEdition("world", "he")).toBe("world");
    expect(chooseNewsEdition("israel", "en")).toBe("israel");
    expect(chooseNewsEdition("mars", "he")).toBe("israel");
    expect(chooseNewsEdition(["israel"], "en")).toBe("world");
  });

  it("puts the reader's own edition first in the tabs", () => {
    expect(editionsInOrder("he")).toEqual(["israel", "world"]);
    expect(editionsInOrder("en")).toEqual(["world", "israel"]);
  });

  it("gives every press side to exactly one edition", () => {
    const all = Object.values(NEWS_EDITIONS).flat();
    expect([...all].sort()).toEqual([...PRESS_SIDES].sort());
    expect(NEWS_EDITIONS.israel).toEqual(["israel"]);
  });

  it("finds a story's Hebrew coverage for Hebrew readers", () => {
    const article = (id: string, language: NewsArticle["language"]): NewsArticle => ({
      id,
      url: `https://${id}.test`,
      outlet: id,
      pressSide: language === "he" ? "israel" : "barcelona",
      titleOriginal: `title ${id}`,
      snippetOriginal: null,
      publishedAt: now,
      titleEn: "Pedri is back",
      summaryEn: null,
      titleHe: null,
      summaryHe: null,
      category: "match",
      certainty: "news",
      topic: "pedri-back",
      playerNames: [],
      language,
      scoopBy: null,
      imageUrl: null,
    });
    const [story] = groupStories([article("md", "es"), article("one", "he")]);
    expect(coverageIn(story!, "he")?.id).toBe("one");
    expect(coverageIn(story!, "en")).toBeNull();
  });

  it("gives Hebrew readers the best Hebrew there is, and none when there is none", () => {
    const article = (id: string, language: NewsArticle["language"], titleHe: string | null): NewsArticle => ({
      id,
      url: `https://${id}.test`,
      outlet: id,
      pressSide: language === "he" ? "israel" : "barcelona",
      titleOriginal: language === "he" ? "כותרת של ONE" : "Titular",
      snippetOriginal: null,
      publishedAt: now,
      titleEn: "Pedri is back",
      summaryEn: null,
      titleHe,
      summaryHe: null,
      category: "match",
      certainty: "news",
      topic: "pedri-back",
      playerNames: [],
      language,
      scoopBy: null,
      imageUrl: null,
    });
    const story = (articles: NewsArticle[], hebrewWriteup: string | null = null): NewsStory => ({
      ...groupStories(articles)[0]!,
      writeup: hebrewWriteup
        ? {
            topic: "pedri-back", headline: "Pedri is back", standfirst: "s", body: ["b"], keyFacts: [],
            quotes: [], whatsNext: null, certainty: "news", articleCount: 1, writtenAt: now,
            hebrew: { headline: hebrewWriteup, standfirst: "ת", body: ["ג"], keyFacts: [], quotes: [], whatsNext: null },
          }
        : null,
    });
    expect(hebrewHeadlineOf(story([article("md", "es", null)]))).toBeNull();
    expect(hebrewHeadlineOf(story([article("md", "es", "פדרי חוזר")]))).toBe("פדרי חוזר");
    expect(hebrewHeadlineOf(story([article("md", "es", "פדרי חוזר"), article("one", "he", null)]))).toBe("כותרת של ONE");
    expect(hebrewHeadlineOf(story([article("md", "es", "פדרי חוזר")], "הכתבה שלנו"))).toBe("הכתבה שלנו");
  });
});

const HOUR = 3_600_000;
const make = (
  id: string,
  over: Partial<NewsArticle> & { hoursAgo?: number } = {},
): NewsArticle => ({
  id,
  url: `https://${id}.test`,
  outlet: id,
  pressSide: "barcelona",
  titleOriginal: `title ${id}`,
  snippetOriginal: null,
  publishedAt: new Date(now.getTime() - (over.hoursAgo ?? 0) * HOUR),
  titleEn: `headline ${id}`,
  summaryEn: null,
  titleHe: null,
  summaryHe: null,
  category: "match",
  certainty: "news",
  topic: "pedri-back",
  playerNames: [],
  language: "es",
  scoopBy: null,
  imageUrl: null,
  ...over,
});

/** About eighty words: what a short but complete story looks like. */
const FULL_TEXT = "Barça have agreed a new contract with the midfielder until 2031. ".repeat(8);

/** Gives a story a write-up with this English text and, when asked, a Hebrew one. */
const written =
  (body: string | null, hebrew: string | null = null) =>
  (story: Story): NewsStory => ({
    ...story,
    writeup:
      body === null
        ? null
        : {
            topic: story.id, headline: `written ${story.id}`, standfirst: "s", body: [body], keyFacts: [],
            quotes: [], whatsNext: null, certainty: story.lead.certainty ?? "news", articleCount: 1, writtenAt: now,
            hebrew: hebrew
              ? { headline: hebrew, standfirst: "ת", body: [hebrew], keyFacts: [], quotes: [], whatsNext: null }
              : null,
          },
  });

describe("heat", () => {
  it("halves a story's heat every half-life", () => {
    const [fresh] = groupStories([make("a"), make("b")]);
    const [old] = groupStories([make("c", { hoursAgo: 12 }), make("d", { hoursAgo: 12 })]);
    expect(heatOf(fresh!, now, 12)).toBeCloseTo(2);
    expect(heatOf(old!, now, 12)).toBeCloseTo(1);
  });

  it("puts a story everyone is running now above a bigger one from two days ago", () => {
    const stories = groupStories([
      ...["a", "b", "c", "d"].map((id) => make(id, { topic: "today" })),
      ...["e", "f", "g", "h", "i", "j", "k", "l"].map((id) =>
        make(id, { topic: "two-days-ago", hoursAgo: 48 }),
      ),
    ]);
    expect(rankByHeat(stories, now, 12).map((story) => story.id)).toEqual(["today", "two-days-ago"]);
  });
});

describe("the spin", () => {
  it("pairs each city's newest headline on stories both cities cover", () => {
    const stories = groupStories([
      make("md", { topic: "clasico", outlet: "Mundo Deportivo", titleEn: "Barça dominate" }),
      make("marca", { topic: "clasico", outlet: "MARCA", pressSide: "madrid", titleEn: "Referee scandal" }),
      make("sport", { topic: "only-barcelona", outlet: "SPORT" }),
    ]);
    const spins = spinsOf(stories, 5);
    expect(spins).toHaveLength(1);
    expect(spins[0]).toMatchObject({
      barcelona: { outlet: "Mundo Deportivo", headline: "Barça dominate" },
      madrid: { outlet: "MARCA", headline: "Referee scandal" },
    });
  });
});

describe("Israel and the world", () => {
  const world = groupStories([
    make("md", { topic: "pedri-back", playerNames: ["Pedri"] }),
    make("as", { topic: "pedri-back", playerNames: ["Pedri"] }),
    make("bbc", { topic: "yamal-contract", category: "club", playerNames: ["Lamine Yamal"] }),
    make("espn", { topic: "yamal-contract", category: "club", playerNames: ["Lamine Yamal"] }),
    make("lonely", { topic: "one-outlet-only" }),
  ]);
  const israel = groupStories([
    make("one", { topic: "pedri-back", pressSide: "israel", language: "he" }),
    // Labelled differently, but the same kind of story about the same player.
    make("sport5", {
      topic: "yamal-new-deal",
      category: "club",
      pressSide: "israel",
      language: "he",
      playerNames: ["Lamine Yamal"],
    }),
    make("walla", { topic: "israeli-angle", pressSide: "israel", language: "he" }),
  ]);
  const byId = (id: string) => israel.find((story) => story.id === id)!;

  it("finds how far an Israeli story has travelled", () => {
    expect(findAbroad(byId("pedri-back"), world)?.outlets).toHaveLength(2);
    expect(findAbroad(byId("yamal-new-deal"), world)?.id).toBe("yamal-contract");
    expect(findAbroad(byId("israeli-angle"), world)).toBeNull();
  });

  it("lists big stories abroad that Israel has not run, and skips one-outlet ones", () => {
    const missing = notYetIn(world, israel.slice(0, 1), 5).map((story) => story.id);
    expect(missing).toEqual(["yamal-contract"]);
    expect(notYetIn(world, israel, 5)).toEqual([]);
  });
});

describe("a story's photo", () => {
  it("uses the lead's photo, else borrows one from other coverage, else none", () => {
    const [none] = groupStories([make("a"), make("b")]);
    expect(photoOf(none!)).toBeNull();
    const [borrowed] = groupStories([make("a"), make("b", { imageUrl: "https://img.test/b.jpg" })]);
    expect(photoOf(borrowed!)).toEqual({ url: "https://img.test/b.jpg", outlet: "b" });
  });
});

describe("the reader's order", () => {
  const story = (id: string, count: number, over: Partial<NewsArticle> = {}) =>
    Array.from({ length: count }, (_, index) => make(`${id}${index}`, { topic: id, ...over }));
  const order = (articles: NewsArticle[]) =>
    orderForReader(
      groupStories(articles).map((one) => written(one.id === "raw" ? null : FULL_TEXT)(one)),
      now,
      10,
    ).map((one) => one.id);

  it("leads with firm news that has a photo, not the hottest opinion piece", () => {
    const articles = [
      ...story("opinion", 5, { certainty: "opinion", imageUrl: "https://img.test/o.jpg" }),
      ...story("plain", 3, { certainty: "reported" }),
      ...story("injury", 2, { certainty: "official", imageUrl: "https://img.test/i.jpg" }),
    ];
    expect(order(articles)).toEqual(["injury", "opinion", "plain"]);
  });

  it("leaves out a headline nobody has written a story for", () => {
    const articles = [...story("done", 2), make("raw", { topic: null })];
    expect(order(articles)).toEqual(["done"]);
  });

  it("leaves out a write-up that only says the headline again", () => {
    const [one] = groupStories(story("mbappe-decision", 1));
    const thin = written("Mbappé has made a major decision about his future.")(one!);
    expect(orderForReader([thin], now, 10)).toEqual([]);
  });

  it("shows a Hebrew reader only stories that open in Hebrew", () => {
    const [inBoth, englishOnly] = groupStories([
      ...story("both", 2, { titleHe: "כותרת בעברית" }),
      ...story("english", 1, { titleHe: "כותרת בעברית" }),
    ]);
    const stories = [written(FULL_TEXT, "הסיפור המלא")(inBoth!), written(FULL_TEXT)(englishOnly!)];
    const ids = (language: "en" | "he") => orderForReader(stories, now, 10, language).map((one) => one.id).sort();
    expect(ids("he")).toEqual(["both"]);
    expect(ids("en")).toEqual(["both", "english"]);
  });
});
