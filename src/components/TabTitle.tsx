"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SITE_NAME } from "@/config/site";
import { useLanguage } from "@/i18n/language";
import { pageTitles, type TabTitles } from "@/i18n/page-titles";

// The last title written here. Next.js does not always rewrite the title when you leave a page
// for one without its own (home), so a title we wrote is cleared back to the brand name.
let lastWritten: string | null = null;
// How many pages are supplying their own title (a match, a player); the fixed-page watcher defers.
let pageTitlesMounted = 0;

/**
 * Keeps the browser-tab title in the page's language. The server always sends the English title,
 * because the language choice lives in this browser. Next.js rewrites the title after every page
 * change, so while the page is Hebrew a watcher puts the Hebrew one back. Pass null to leave the
 * title alone.
 */
export function useTabTitle(titles: TabTitles | null) {
  const language = useLanguage();
  const wanted = titles?.[language] ?? null;
  useEffect(() => {
    if (!wanted) {
      if (pageTitlesMounted === 0 && document.title === lastWritten) document.title = SITE_NAME;
      return;
    }
    const apply = () => {
      lastWritten = wanted;
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watcher.disconnect();
  }, [wanted]);
}

/** In the layout: gives every fixed page its tab title in the chosen language. */
export function TabTitle() {
  useTabTitle(pageTitles(usePathname()));
  return null;
}

/** For a page whose title depends on its data (a match, a player): hand it both titles. */
export function DataTabTitle({ titles }: { titles: TabTitles }) {
  useEffect(() => {
    pageTitlesMounted += 1;
    return () => {
      pageTitlesMounted -= 1;
    };
  }, []);
  useTabTitle(titles);
  return null;
}
