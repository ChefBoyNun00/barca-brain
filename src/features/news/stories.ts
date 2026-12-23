import { STORY_FALLBACK_MOMENTS, type Moment } from "@/config/moments";
import {
  NEWS_CATCH_ALL_TOPICS,
  NEWS_MAX_AGE_DAYS,
  NEWS_HEAT_HALF_LIFE_HOURS,
  NEWS_BYLINE_ORDER,
  NEWS_LEAD_CANDIDATES,
  NEWS_PHOTO_MIN_WIDTH,
  NEWS_PHOTO_PLACEHOLDERS,
  NEWS_PHOTO_STALE_DAYS,
  NEWS_PHOTO_UPSIZE,
  NEWS_STORY_MIN_CHARS,
  NEWS_STORY_MIN_OUTLETS,
  NEWS_STORY_MIN_SOURCE_CHARS,
  type PressSide,
  type ScoopJournalist,
} from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import type {
  NewsArticle,
  NewsCategory,
  NewsCertainty,
  StoryWriteup,
} from "@/domain/news";
import { translate, type Language } from "@/i18n/dictionary";

/** One real-world story, however many outlets covered it. */
export type Story = {
  id: string;
  lead: NewsArticle;
  coverage: NewsArticle[];
  /** The outlets in the coverage loaded here; ranking uses these. */
  outlets: string[];
  /** How many outlets ran it in all, loaded here or not: the number readers see. */
  outletCount: number;
  sides: PressSide[];
  players: string[];
  latestAt: Date;
  /** The best photo any outlet ran with it, chosen when the stories are grouped. */
  photo: StoryPhoto | null;
};

const CERTAINTY_ORDER: NewsCertainty[] = [
  "official",
  "reported",
  "news",
  "opinion",
  "rumour",
];

const firmness = (article: NewsArticle) => {
  const position = article.certainty
    ? CERTAINTY_ORDER.indexOf(article.certainty)
    : -1;
  return position === -1 ? CERTAINTY_ORDER.length : position;
};

/** The headline shown is the firmest report, then the one with the most detail. */
function pickLead(articles: NewsArticle[]): NewsArticle {
  return [...articles].sort(
    (a, b) =>
      firmness(a) - firmness(b) ||
      Number(Boolean(b.summaryEn)) - Number(Boolean(a.summaryEn)) ||
      b.publishedAt.getTime() - a.publishedAt.getTime(),
  )[0]!;
}

/** The model can still reach for a catch-all, which must not merge unrelated stories. */
const CATCH_ALL_TOPICS = new Set(NEWS_CATCH_ALL_TOPICS);

const unique = <T>(items: T[]) => [...new Set(items)];

const BYLINE_RANK = new Map(NEWS_BYLINE_ORDER.map((outlet, index) => [outlet, index]));

/** Best-known outlets first, so a byline never leads with an aggregator; the rest keep their order. */
const bylineRank = (outlet: string) => BYLINE_RANK.get(outlet) ?? BYLINE_RANK.size;
const inBylineOrder = (outlets: string[]) =>
  [...outlets].sort((a, b) => bylineRank(a) - bylineRank(b));

/**
 * Whether the writer will ever pick this story up: the same rule as getTopicsToWrite. A story from
 * one outlet, or with hardly any text, is never written, so its page must not promise that it is on the way.
 */
export function willBeWritten(story: Story, now: Date): boolean {
  if (now.getTime() - story.latestAt.getTime() > NEWS_MAX_AGE_DAYS * DAY_MS) return false;
  const { topic } = story.lead;
  if (topic === null || CATCH_ALL_TOPICS.has(topic) || story.outlets.length < NEWS_STORY_MIN_OUTLETS) return false;
  const text = story.coverage.reduce((total, article) => total + (article.snippetOriginal?.length ?? 0), 0);
  return text >= NEWS_STORY_MIN_SOURCE_CHARS;
}

/** Articles arrive newest first. Untranslated ones have no topic, so each stands alone. */
export function groupStories(articles: NewsArticle[]): Story[] {
  const groups = new Map<string, NewsArticle[]>();
  for (const article of articles) {
    const key =
      article.topic && !CATCH_ALL_TOPICS.has(article.topic)
        ? article.topic
        : article.id;
    groups.set(key, [...(groups.get(key) ?? []), article]);
  }
  const shared = sharedPhotos([...groups.values()]);
  return [...groups.entries()]
    .map(([id, coverage]) => {
      const outlets = inBylineOrder(unique(coverage.map((article) => article.outlet)));
      const latestAt = new Date(
        Math.max(...coverage.map((article) => article.publishedAt.getTime())),
      );
      return {
        id,
        lead: pickLead(coverage),
        coverage,
        outlets,
        outletCount: outlets.length,
        sides: unique(coverage.map((article) => article.pressSide)),
        players: unique(coverage.flatMap((article) => article.playerNames)),
        latestAt,
        photo: pickPhoto(coverage, latestAt, shared),
      };
    })
    .sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());
}

/** Photo addresses that turn up on more than one story: an outlet's file photo, not this story's. */
function sharedPhotos(groups: NewsArticle[][]): Set<string> {
  const storiesPerPhoto = new Map<string, number>();
  for (const coverage of groups) {
    for (const url of unique(coverage.flatMap((article) => article.imageUrl ?? []))) {
      storiesPerPhoto.set(url, (storiesPerPhoto.get(url) ?? 0) + 1);
    }
  }
  return new Set(
    [...storiesPerPhoto].filter(([, count]) => count > 1).map(([url]) => url),
  );
}

/** The big version of a thumbnail address, where the outlet serves one. */
const upsize = (url: string) =>
  NEWS_PHOTO_UPSIZE.reduce((out, rule) => out.replace(rule.match, rule.replace), url);

const isPlaceholder = (url: string) =>
  NEWS_PHOTO_PLACEHOLDERS.some((pattern) => pattern.test(url));

/** The width an address states ("-1024x576.jpg", "w_300", "?width=700", "/standard/240/"), if any. */
function widthIn(url: string): number | null {
  const match =
    url.match(/-(\d{3,4})x\d{3,4}\.\w+(?:$|\?)/) ??
    url.match(/[?&](?:w|width)=(\d{2,4})\b/) ??
    url.match(/\bw_(\d{2,4})\b/) ??
    url.match(/\/standard\/(\d{2,4})\//);
  return match ? Number(match[1]) : null;
}

const DAY_MS = 86_400_000;

/** A file photo: filed under a month ("/2026/10/") well before the story broke. */
function isStale(url: string, storyAt: Date): boolean {
  const match = url.match(/\/(20\d{2})\/(0[1-9]|1[0-2])\//);
  if (!match) return false;
  const filedBy = Date.UTC(Number(match[1]), Number(match[2]), 1); // the end of that month
  return storyAt.getTime() - filedBy > NEWS_PHOTO_STALE_DAYS * DAY_MS;
}

/**
 * The best photo across every outlet covering the story, not just the first one found. Stand-ins
 * (logos, an outlet's default collage) never count; a photo also used on other stories, filed
 * months ago, or too small to fill a card only wins when nothing better exists. Ties go to the
 * firmest, newest report, since coverage arrives in that order.
 */
function pickPhoto(
  coverage: NewsArticle[],
  storyAt: Date,
  shared: Set<string>,
): StoryPhoto | null {
  let best: { photo: StoryPhoto; score: number } | null = null;
  for (const article of [pickLead(coverage), ...coverage]) {
    if (!article.imageUrl || isPlaceholder(article.imageUrl)) continue;
    const url = upsize(article.imageUrl);
    const width = widthIn(url);
    const score =
      (shared.has(article.imageUrl) ? 0 : 4) +
      (isStale(url, storyAt) ? 0 : 2) +
      (width === null || width >= NEWS_PHOTO_MIN_WIDTH ? 1 : 0);
    if (!best || score > best.score) best = { photo: { url, outlet: article.outlet }, score };
  }
  return best?.photo ?? null;
}

/** Both cities on one story is worth flagging, because they read it differently. */
export const isCoveredByBothCities = (story: Story) =>
  story.sides.includes("barcelona") && story.sides.includes("madrid");

export type SideFilter = "all" | "barcelona" | "madrid" | "english" | "both";
export type CategoryFilter = "all" | NewsCategory;

export function filterStories<S extends Story>(
  stories: S[],
  filters: { category: CategoryFilter; side: SideFilter },
): S[] {
  return stories.filter((story) => {
    if (filters.category !== "all") {
      if (
        !story.coverage.some((article) => article.category === filters.category)
      )
        return false;
    }
    if (filters.side === "both") return isCoveredByBothCities(story);
    return filters.side === "all" || story.sides.includes(filters.side);
  });
}

/** Stories that mention a player, for their card. */
export const findPlayerStories = (
  stories: Story[],
  playerName: string,
  limit: number,
) =>
  stories.filter((story) => story.players.includes(playerName)).slice(0, limit);

const MINUTE_MS = 60_000;

export function formatStoryAge(
  date: Date,
  now: Date,
  language: Language = "en",
): string {
  const minutes = Math.max(
    0,
    Math.round((now.getTime() - date.getTime()) / MINUTE_MS),
  );
  if (minutes < 60)
    return translate(language, "age.minutes", { n: Math.max(minutes, 1) });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return translate(language, "age.hours", { n: hours });
  const days = Math.round(hours / 24);
  return days === 1
    ? translate(language, "age.day")
    : translate(language, "age.days", { n: days });
}

export type StoryTopic = NewsCategory;

/** The row a story sits in. Untranslated stories have no category yet, so they go under "other". */
export const topicOf = (story: Story): StoryTopic =>
  story.lead.category ?? "other";

/** The top story: the one most outlets are running, among the freshest, then the newest. */
export function pickHero<S extends Story>(
  stories: S[],
  freshest = 10,
): S | null {
  return (
    [...stories.slice(0, freshest)].sort(
      (a, b) =>
        b.outlets.length - a.outlets.length ||
        b.latestAt.getTime() - a.latestAt.getTime(),
    )[0] ?? null
  );
}

/** A story with its full write-up, once Claude has written one. */
export type NewsStory = Story & { writeup: StoryWriteup | null };

export function attachWriteups(
  stories: Story[],
  writeups: StoryWriteup[],
): NewsStory[] {
  const byTopic = new Map(writeups.map((writeup) => [writeup.topic, writeup]));
  return stories.map((story) => ({
    ...story,
    writeup: byTopic.get(story.id) ?? null,
  }));
}

/** Only stories grouped under a real topic have a page of their own. */
export const hasStoryPage = (story: Story) => story.lead.topic === story.id;

/** A story's photo and whose it is (see pickPhoto). */
export type StoryPhoto = { url: string; outlet: string };

export const photoOf = (story: Story): StoryPhoto | null => story.photo;

/** Each outlet once, by its newest report, so a story nine reports deep does not list one outlet nine times. */
export function newestPerOutlet(coverage: NewsArticle[]): NewsArticle[] {
  const newest = new Map<string, NewsArticle>();
  for (const article of coverage) {
    const seen = newest.get(article.outlet);
    if (!seen || article.publishedAt > seen.publishedAt) newest.set(article.outlet, article);
  }
  return [...newest.values()];
}

/** The same story always gets the same club photo; neighbouring stories mostly get different ones. */
export function fallbackMomentOf(story: Pick<Story, "id">): Moment {
  const hash = [...String(story.id)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0);
  return STORY_FALLBACK_MOMENTS[hash % STORY_FALLBACK_MOMENTS.length]!;
}

/** Keeps a score in one piece: without this, "4–1" can break after the dash at a line's end. */
export const keepScores = (text: string): string =>
  text.replace(/(\d)([–-])(?=\d)/g, "$1\u2060$2\u2060");

export const headlineOf = (story: NewsStory) =>
  story.writeup?.headline ?? story.lead.titleEn ?? story.lead.titleOriginal;

export const standfirstOf = (story: NewsStory) =>
  story.writeup?.standfirst ?? story.lead.summaryEn;

/**
 * For a Hebrew reader, the best Hebrew there is: our Hebrew write-up, else an Israeli outlet's own
 * headline, else the lead's translated headline. Null when the story has no Hebrew yet.
 */
export const hebrewHeadlineOf = (story: NewsStory): string | null =>
  story.writeup?.hebrew?.headline ??
  coverageIn(story, "he")?.titleOriginal ??
  story.lead.titleHe ??
  null;

/** The Hebrew summary under the headline, chosen the same way. */
export const hebrewStandfirstOf = (story: NewsStory): string | null =>
  story.writeup?.hebrew?.standfirst ??
  coverageIn(story, "he")?.snippetOriginal ??
  story.lead.summaryHe ??
  null;

/**
 * The summary a reader gets. A Hebrew reader never gets an English paragraph under a Hebrew
 * headline: while the Hebrew is still being written there is simply no summary.
 */
export const standfirstFor = (story: NewsStory, language: Language): string =>
  (language === "he" ? hebrewStandfirstOf(story) : standfirstOf(story)) ?? "";

export const certaintyOf = (story: NewsStory): NewsCertainty | null =>
  story.writeup?.certainty ?? story.lead.certainty;

/** The journalist whose reporting a story carries, if any outlet credits one. */
export const scoopOf = (story: Story): ScoopJournalist | null =>
  story.coverage.find((article) => article.scoopBy)?.scoopBy ?? null;

/** Still waiting for translation, and not already in English. */
export const isUntranslated = (story: Story) =>
  story.lead.titleEn === null && story.lead.language !== "en";

/**
 * How close a deal is, as four steps: talk, a firm report, a named insider, done.
 * Opinion and plain news sit at the first step, because neither moves a deal on.
 */
export type MeterStep = 1 | 2 | 3 | 4;

export function meterStepOf(story: NewsStory): MeterStep {
  const certainty = certaintyOf(story);
  if (certainty === "official") return 4;
  if (scoopOf(story) && certainty === "reported") return 3;
  if (certainty === "reported") return 2;
  return 1;
}

const HOUR_MS = 3_600_000;

export const isBreaking = (story: Story, now: Date, hours: number) =>
  now.getTime() - story.latestAt.getTime() < hours * HOUR_MS;

/** The newest coverage written in this language, if any outlet covered the story in it. */
export const coverageIn = (story: Story, language: NewsArticle["language"]) =>
  story.coverage.find((article) => article.language === language) ?? null;

/**
 * How hot a story is: the outlets running it, halved for every half-life since the latest one.
 * A story ten outlets ran this morning beats one twelve outlets ran two days ago.
 */
export function heatOf(story: Story, now: Date, halfLifeHours: number): number {
  const hours = Math.max(0, now.getTime() - story.latestAt.getTime()) / HOUR_MS;
  return story.outlets.length * 0.5 ** (hours / halfLifeHours);
}

/** Hottest first. Ties go to the newer story. */
export function rankByHeat<S extends Story>(
  stories: S[],
  now: Date,
  halfLifeHours: number,
): S[] {
  return [...stories].sort(
    (a, b) =>
      heatOf(b, now, halfLifeHours) - heatOf(a, now, halfLifeHours) ||
      b.latestAt.getTime() - a.latestAt.getTime(),
  );
}

/** When the first outlet we read ran the story. */
export const brokeAt = (story: Story): Date =>
  new Date(Math.min(...story.coverage.map((article) => article.publishedAt.getTime())));

/** Whoever ran it first, or null when only one outlet has it and "first" would say nothing. */
export function firstReportOf(story: Story): NewsArticle | null {
  if (story.outlets.length < 2) return null;
  return story.coverage.reduce((first, article) =>
    article.publishedAt < first.publishedAt ? article : first,
  );
}

/** The order the press sides sit in the stand, so each makes one block of colour. */
export const STAND_ORDER: readonly PressSide[] = [
  "barcelona",
  "official",
  "national",
  "english",
  "israel",
  "madrid",
];

/**
 * The stand: one card per outlet running the story, in blocks by press side, like a mosaic the
 * fans hold up at the Camp Nou. Outlets we only know the number of are null: a card, no colour.
 */
export function standOf(story: Story): (PressSide | null)[] {
  const sides = newestPerOutlet(story.coverage)
    .map((article) => article.pressSide)
    .sort((a, b) => STAND_ORDER.indexOf(a) - STAND_ORDER.indexOf(b));
  const uncoloured = Math.max(0, story.outletCount - sides.length);
  return [...sides, ...Array.from({ length: uncoloured }, () => null)];
}

/** A player in the news and the story that puts him there. */
export type Face<S extends Story = Story> = { player: SquadPlayer; story: S };

/**
 * The squad players today's stories are about, most important story first, one story each: a
 * player whose only stories are already under someone else's face is left out, so no headline
 * repeats. Only players we have a photo of: the row is about their faces.
 */
export function facesOf<S extends Story>(ranked: S[], squad: SquadPlayer[], limit: number): Face<S>[] {
  const taken = new Set<string>();
  return unique(ranked.flatMap((story) => story.players))
    .flatMap((name) => {
      const player = squad.find((candidate) => candidate.name === name && candidate.photo);
      const story = ranked.find((candidate) => candidate.players.includes(name) && !taken.has(candidate.id));
      if (!player || !story) return [];
      taken.add(story.id);
      return [{ player, story }];
    })
    .slice(0, limit);
}

const plainText = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** The league clubs a headline names, besides Barça, so the story can carry their real crest. */
export function rivalsIn(story: NewsStory, table: LeagueRow[], limit = 1): LeagueRow[] {
  const headline = ` ${plainText(headlineOf(story)).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return table
    .filter((row) => !row.isBarca && row.logoUrl && headline.includes(` ${plainText(row.name)} `))
    .slice(0, limit);
}

/** One city's take on a story: its newest headline from that city's press. */
export type CityTake = {
  outlet: string;
  headline: string;
  language: NewsArticle["language"];
};

const takeFrom = (story: Story, side: PressSide): CityTake | null => {
  const article = story.coverage.find((item) => item.pressSide === side);
  if (!article) return null;
  return {
    outlet: article.outlet,
    headline: article.titleEn ?? article.titleOriginal,
    language: article.titleEn ? "en" : article.language,
  };
};

/** The same story as Barcelona's press and Madrid's press tell it, hottest first. */
export function spinsOf<S extends Story>(ranked: S[], limit: number) {
  return ranked
    .flatMap((story) => {
      const barcelona = takeFrom(story, "barcelona");
      const madrid = takeFrom(story, "madrid");
      return barcelona && madrid ? [{ story, barcelona, madrid }] : [];
    })
    .slice(0, limit);
}

/** A city's newest headline a reader of this language can read, or null when there is none yet. */
function readableTake(story: Story, side: PressSide, language: Language): CityTake | null {
  for (const article of story.coverage) {
    if (article.pressSide !== side) continue;
    const headline = language === "he" ? article.titleHe : article.titleEn;
    if (headline) return { outlet: article.outlet, headline, language };
  }
  return null;
}

/** The hottest story both cities covered, told by each in the reader's language. */
export function twoCitiesOf<S extends Story>(ranked: S[], language: Language) {
  for (const story of ranked) {
    const barcelona = readableTake(story, "barcelona", language);
    const madrid = readableTake(story, "madrid", language);
    if (barcelona && madrid) return { story, barcelona, madrid };
  }
  return null;
}

/**
 * The world story an Israeli story matches: the same topic label, or, since two batches can
 * label one story differently, the same kind of story about the same player.
 */
export function findAbroad<S extends Story>(
  story: Story,
  world: S[],
): S | null {
  const sameTopic = world.find((other) => other.id === story.id);
  if (sameTopic) return sameTopic;
  if (story.players.length === 0) return null;
  return (
    world.find(
      (other) =>
        topicOf(other) === topicOf(story) &&
        other.players.some((player) => story.players.includes(player)),
    ) ?? null
  );
}

/** Big stories abroad that no Israeli outlet has picked up yet, hottest first. */
export function notYetIn<S extends Story>(
  rankedWorld: S[],
  local: Story[],
  limit: number,
): S[] {
  return rankedWorld
    .filter(hasStoryPage)
    .filter((story) => story.outlets.length > 1)
    .filter((story) => !local.some((mine) => findAbroad(mine, [story])))
    .slice(0, limit);
}

/** A lead should be news, not someone's view or a whisper. */
const isFirmNews = (story: NewsStory) => {
  const certainty = certaintyOf(story);
  return certainty !== "opinion" && certainty !== "rumour";
};

/**
 * Whether opening the story gives this reader the whole of it: a write-up with something to say, in
 * their own language. A bare headline, or one with a single line under it, is not a story yet.
 */
export function isFullStory(story: NewsStory, language: Language): boolean {
  const { writeup } = story;
  if (!writeup || writeup.body.join(" ").length < NEWS_STORY_MIN_CHARS) return false;
  return language !== "he" || writeup.hebrew !== null;
}

/**
 * Most important first, and only full stories (isFullStory): a headline without its story, or one
 * whose Hebrew is not ready for a Hebrew reader, waits for a later run instead. The lead is
 * the most important firm news story with a photo among the top few; failing that, firm news
 * without a photo; failing that, simply the most important story.
 */
export function orderForReader(
  stories: NewsStory[],
  now: Date,
  limit: number,
  language: Language = "en",
): NewsStory[] {
  const ranked = rankByHeat(
    stories.filter((story) => isFullStory(story, language)),
    now,
    NEWS_HEAT_HALF_LIFE_HOURS,
  ).slice(0, limit);
  const top = ranked.slice(0, NEWS_LEAD_CANDIDATES);
  const lead =
    top.find((story) => isFirmNews(story) && photoOf(story)) ??
    top.find(isFirmNews) ??
    ranked[0];
  if (!lead) return ranked;
  return [lead, ...ranked.filter((story) => story !== lead)];
}
