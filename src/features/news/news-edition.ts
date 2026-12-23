import { NEWS_EDITION_BY_LANGUAGE, NEWS_EDITION_IDS, type NewsEdition } from "@/config/news";
import type { Language } from "@/i18n/dictionary";

/** Anything from a URL is checked against the known editions, or ignored. */
export function parseNewsEdition(value: unknown): NewsEdition | null {
  return NEWS_EDITION_IDS.find((id) => id === value) ?? null;
}

/**
 * The address's ?edition= wins, so a tab or a shared link shows what it says. Otherwise the
 * language decides. An earlier choice is not remembered: it would put the other country's news first.
 */
export function chooseNewsEdition(fromUrl: unknown, language: Language): NewsEdition {
  return parseNewsEdition(fromUrl) ?? NEWS_EDITION_BY_LANGUAGE[language];
}

/** The tabs in the reader's order: their own edition first. */
export function editionsInOrder(language: Language): NewsEdition[] {
  const own = NEWS_EDITION_BY_LANGUAGE[language];
  return [own, ...NEWS_EDITION_IDS.filter((id) => id !== own)];
}
