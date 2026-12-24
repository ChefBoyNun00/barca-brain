import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { HEBREW_MODEL, NEWS_MAX_OUTPUT_TOKENS, NEWS_MODEL, type PricedModel } from "@/config/ai";
import { NEWS_CATEGORIES, NEWS_CERTAINTIES } from "@/domain/news";
import type { NewsAi } from "@/server/news/types";
import { TRANSLATE_NEWS_PROMPT, WRITE_BRIEFING_PROMPT } from "./prompts/news.v7";
import {
  BRIEFING_TO_HEBREW_PROMPT,
  HEADLINES_TO_HEBREW_PROMPT,
  STORY_TO_HEBREW_PROMPT,
} from "./prompts/hebrew.v6";
import { WRITE_STORY_PROMPT } from "./prompts/stories.v5";
import { SAME_STORIES_PROMPT } from "./prompts/topics.v2";
import type { AddUsage } from "./usage";

const TranslationsSchema = z.object({
  articles: z.array(
    z.object({
      id: z.string(),
      relevant: z.boolean(),
      titleEn: z.string(),
      summaryEn: z.string().nullable(),
      category: z.enum(NEWS_CATEGORIES),
      certainty: z.enum(NEWS_CERTAINTIES),
      topic: z.string(),
      players: z.array(z.string()),
    }),
  ),
});

const SameStoriesSchema = z.object({ groups: z.array(z.array(z.string())) });

const BriefingSchema = z.object({
  headline: z.string(),
  bullets: z.array(z.object({ text: z.string(), topic: z.string().nullable() })),
});

const StorySchema = z.object({
  headline: z.string(),
  standfirst: z.string(),
  body: z.array(z.string()),
  keyFacts: z.array(z.string()),
  quotes: z.array(z.object({ text: z.string(), speaker: z.string(), outlet: z.string() })),
  whatsNext: z.string().nullable(),
  certainty: z.enum(NEWS_CERTAINTIES),
});

const HebrewHeadlinesSchema = z.object({
  articles: z.array(z.object({ id: z.string(), titleHe: z.string(), summaryHe: z.string().nullable() })),
});

const WriteupTextSchema = z.object({
  headline: z.string(),
  standfirst: z.string(),
  body: z.array(z.string()),
  keyFacts: z.array(z.string()),
  quotes: z.array(z.object({ text: z.string(), speaker: z.string(), outlet: z.string() })),
  whatsNext: z.string().nullable(),
});

/**
 * Hebrew output may mix in whole Latin words (outlet names such as AS or DAZN), never another alphabet.
 * The model once slipped Russian letters into a Hebrew name ("מוретו"); such text is refused,
 * so the item stays in English and is translated again next run.
 */
const FOREIGN_SCRIPT = /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Armenian}\p{Script=Georgian}]/u;

/** Letters a Hebrew word may carry in front of a whole foreign one: "וSPORT", "כשSPORT", "הVIP". */
const PREFIX_ON_LATIN = /^[משהוכלב]{1,4}(?=\p{Script=Latin})([\p{Script=Latin}\p{M}\d]+)$/u;
const MIXED = /\p{Script=Hebrew}\p{M}*\p{Script=Latin}|\p{Script=Latin}\p{M}*\p{Script=Hebrew}/u;
/** Marks that steer text direction. Invisible, so they must not hide a join. */
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;
/** The geresh of a foreign sound (ג׳, ז׳, צ׳) is part of the word: "אזרבייג׳ub". Elsewhere it is a quote mark. */
const SOUND_GERESH = /(?<=[גדזחטעצץת])[׳'’]/g;

/**
 * Words with Latin letters inside the Hebrew ("לapורטה", "מourinho", "תומas"). A Hebrew prefix on a
 * whole Latin name is fine, and so is anything joined by a hyphen ("ב־DAZN", "ה-hat-trick"). Without
 * the hyphen the Latin part needs a capital letter: that tells "וbeIN" from "מourinho", where the
 * first letter of the name itself was swapped, and from "הat-trick", which has lost its h. It also
 * refuses plain English left in, such as "הderby".
 */
export function findMixedWords(text: string): string[] {
  const words = text.replace(INVISIBLE, "").replace(SOUND_GERESH, "").match(/[\p{L}\p{M}\d]+/gu) ?? [];
  return words.filter((word) => {
    if (!MIXED.test(word)) return false;
    const latin = PREFIX_ON_LATIN.exec(word)?.[1];
    return !latin || !/\p{Lu}/u.test(latin);
  });
}

/** Every piece of text in a value. Read one by one: in JSON, a line break is written with a Latin "n". */
function textsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(textsIn);
  return [];
}

export function assertCleanHebrew(value: unknown): void {
  const texts = textsIn(value);
  for (const text of texts) {
    const found = FOREIGN_SCRIPT.exec(text);
    if (found) throw new Error(`Hebrew text contains a letter from another alphabet: "${found[0]}"`);
  }
  const mixed = [...new Set(texts.flatMap(findMixedWords))];
  if (mixed.length > 0) {
    throw new Error(`Hebrew text has Latin letters inside a word: ${mixed.map((word) => `"${word}"`).join(", ")}`);
  }
}

/**
 * The model sometimes drops the space after "את" ("אתשער", "אתההתקפה"). Real words that start with
 * these letters (אתלטיקו, אתר, אתגר, אתמול, אתכם...) are left alone; add one here if it ever gets split.
 */
const GLUED_ET = /(?<![א-ת׳״])את(?!לט|ר|ג|מול|נחתא|ונה|יופ|אר|ני|נו)(?=[א-ת]{3})/g;

export function splitGluedEt<T>(value: T): T {
  if (typeof value === "string") return value.replace(GLUED_ET, "את ") as T;
  if (Array.isArray(value)) return value.map(splitGluedEt) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, splitGluedEt(item)])) as T;
  }
  return value;
}

/** Structured output guarantees the shape. A refusal or cut-off leaves it empty. */
function requireParsed<T>(parsed: T | null, stopReason: string | null): T {
  if (parsed === null) throw new Error(`Claude returned no usable output (${stopReason})`);
  return parsed;
}

export function createNewsAi(client: Anthropic, addUsage?: AddUsage): NewsAi {
  /** Counts the answer's tokens first: one that turns out unusable is paid for as well. */
  function outputOf<T>(
    model: PricedModel,
    response: { parsed_output: T | null; stop_reason: string | null; usage: Anthropic.Usage },
  ): T {
    addUsage?.(model, response.usage);
    return requireParsed(response.parsed_output, response.stop_reason);
  }

  return {
    async translate(articles, { squad, topics }) {
      const response = await client.messages.parse({
        model: NEWS_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: TRANSLATE_NEWS_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(TranslationsSchema) },
        messages: [{ role: "user", content: JSON.stringify({ squad, topics, articles }) }],
      });
      const known = new Set(squad);
      return outputOf(NEWS_MODEL, response).articles.map((item) => ({
        ...item,
        players: item.players.filter((name) => known.has(name)),
      }));
    },

    async sameStories(topics) {
      const response = await client.messages.parse({
        model: NEWS_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: SAME_STORIES_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(SameStoriesSchema) },
        messages: [{ role: "user", content: JSON.stringify({ topics }) }],
      });
      return outputOf(NEWS_MODEL, response).groups;
    },

    async writeBriefing(stories) {
      const response = await client.messages.parse({
        model: NEWS_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: WRITE_BRIEFING_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(BriefingSchema) },
        messages: [{ role: "user", content: JSON.stringify({ stories }) }],
      });
      return outputOf(NEWS_MODEL, response);
    },

    async writeStory(topic, sources) {
      const response = await client.messages.parse({
        model: NEWS_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: WRITE_STORY_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(StorySchema) },
        messages: [{ role: "user", content: JSON.stringify({ topic, sources }) }],
      });
      const story = outputOf(NEWS_MODEL, response);
      if (story.body.length === 0) throw new Error(`Empty story for ${topic}`);
      return story;
    },

    async headlinesToHebrew(headlines) {
      const response = await client.messages.parse({
        model: HEBREW_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: HEADLINES_TO_HEBREW_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(HebrewHeadlinesSchema) },
        messages: [{ role: "user", content: JSON.stringify({ articles: headlines }) }],
      });
      // One bad headline should not cost the batch: drop it, and it is asked for again next run.
      return splitGluedEt(outputOf(HEBREW_MODEL, response).articles).filter((headline) => {
        try {
          assertCleanHebrew(headline);
          return true;
        } catch {
          return false;
        }
      });
    },

    async storyToHebrew(story) {
      const response = await client.messages.parse({
        model: HEBREW_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: STORY_TO_HEBREW_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(WriteupTextSchema) },
        messages: [{ role: "user", content: JSON.stringify(story) }],
      });
      const translated = splitGluedEt(outputOf(HEBREW_MODEL, response));
      // The model sometimes adds a last paragraph that is only a full stop.
      const hebrew = { ...translated, body: translated.body.filter((text) => /\p{L}/u.test(text)) };
      assertCleanHebrew(hebrew);
      // A translation that lost paragraphs is worse than English: refuse it, retry next run.
      if (hebrew.body.length !== story.body.length) {
        throw new Error(`Hebrew story has ${hebrew.body.length} paragraphs, English has ${story.body.length}`);
      }
      return hebrew;
    },

    async briefingToHebrew(briefing) {
      const response = await client.messages.parse({
        model: HEBREW_MODEL,
        max_tokens: NEWS_MAX_OUTPUT_TOKENS,
        system: BRIEFING_TO_HEBREW_PROMPT,
        output_config: { effort: "low", format: zodOutputFormat(BriefingSchema) },
        messages: [{ role: "user", content: JSON.stringify(briefing) }],
      });
      const hebrew = splitGluedEt(outputOf(HEBREW_MODEL, response));
      assertCleanHebrew(hebrew);
      // Topics are keys that link bullets to stories: always the English ones, whatever came back.
      return {
        headline: hebrew.headline,
        bullets: hebrew.bullets.map((bullet, index) => ({
          text: bullet.text,
          topic: briefing.bullets[index]?.topic ?? null,
        })),
      };
    },
  };
}
