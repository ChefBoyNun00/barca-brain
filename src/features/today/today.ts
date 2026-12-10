import { DISPLAY_LOCALES, DISPLAY_TIME_ZONE } from "@/config/display";
import { NEWS_CATCH_ALL_TOPICS } from "@/config/news";
import type { BriefingText, NewsBriefing } from "@/domain/news";
import type { Language } from "@/i18n/dictionary";

const HOUR_MS = 3_600_000;

/**
 * The briefing to show, in the reader's language, or null. Null when it is older than
 * `freshHours` (it would describe old news), and in Hebrew when it has no Hebrew yet: an English
 * briefing on a Hebrew page is never shown.
 */
export function briefingInLanguage(
  briefing: NewsBriefing | null,
  language: Language,
  now: Date,
  freshHours: number,
): BriefingText | null {
  if (!briefing) return null;
  if (now.getTime() - briefing.createdAt.getTime() >= freshHours * HOUR_MS) return null;
  return language === "he" ? briefing.hebrew : { headline: briefing.headline, bullets: briefing.bullets };
}

/** A bullet's story page, unless it has no story or a catch-all label that is not one story. */
export function storyPath(topic: string | null): string | null {
  if (!topic || NEWS_CATCH_ALL_TOPICS.includes(topic)) return null;
  return `/news/${encodeURIComponent(topic)}`;
}

/** "Thursday, 10 December", or in Hebrew, for the day it is in Israel. */
export function israelDay(now: Date, language: Language): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALES[language], {
    timeZone: DISPLAY_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
}

/** "10.12": the day and month in Israel, for the share picture. */
export function israelShortDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: DISPLAY_TIME_ZONE,
    day: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const part = (type: "day" | "month") => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")}.${part("month")}`;
}

/**
 * "2026-12-10": the day in Israel. Shared links and the picture carry it, because WhatsApp keeps
 * a link's preview for days: without it, tomorrow's link would show today's headline.
 */
export function israelIsoDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DISPLAY_TIME_ZONE }).format(now);
}
