"use client";

import type { NewsArticle } from "@/domain/news";
import { useLanguage, useT } from "@/i18n/language";
import { isolate } from "./StoryPicture";
import { formatStoryAge } from "./stories";

/** "First to report it: SPORT, 15h ago", in the reader's language. */
export function FirstReport({ article, now }: { article: NewsArticle; now: Date }) {
  const t = useT();
  const age = formatStoryAge(article.publishedAt, now, useLanguage());
  return <>{t("news.firstReport", { outlet: isolate(article.outlet), age })}</>;
}
