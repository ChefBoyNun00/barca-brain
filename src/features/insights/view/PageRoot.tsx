"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/i18n/language";

/**
 * The page's outer box, marked with the language its words are in. The server always sends English,
 * and this page's content arrives after <LanguageReady /> has already shown the site, so on a slow
 * phone a Hebrew reader could catch a glimpse of English. The stylesheet keeps the box out of sight
 * until the mark matches the page's language.
 */
export function PageRoot({ children }: { children: ReactNode }) {
  return (
    <div className="iv" data-words={useLanguage()}>
      {children}
    </div>
  );
}
