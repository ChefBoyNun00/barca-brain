import { SITE_NAME } from "@/config/site";
import { translate, type Language, type TextKey } from "./dictionary";

/**
 * The browser-tab title of each fixed page, in both languages. English is what the page sets in its
 * own `metadata` (a test keeps the two equal). Hebrew is not new wording: each page points at a
 * word the app already has (the menu and footer labels, the page headings). To change a Hebrew
 * title, change the word it points at.
 */
export const PAGE_TITLES: Record<string, { en: string; he: TextKey }> = {
  "/news": { en: "Today at Barça", he: "news.title" },
  "/matches": { en: "Matches", he: "matches.title" },
  "/table": { en: "The table", he: "table.title" },
  "/squad": { en: "The squad", he: "squad.title" },
  "/insights": { en: "Insights", he: "nav.insights" },
  "/today": { en: "Barça today", he: "today.title" },
  "/club": { en: "More than a club", he: "nav.club" },
  "/season": { en: "Weave the ending", he: "explore.ending" },
  "/privacy": { en: "Privacy", he: "footer.privacy" },
  "/terms": { en: "Terms of use", he: "footer.terms" },
  "/accessibility": { en: "Accessibility statement", he: "footer.accessibility" },
  "/credits": { en: "Credits", he: "credits.title" },
};

/** "<page name> · Casa Barça", the same shape on every tab. */
export const withBrand = (name: string) => `${name} · ${SITE_NAME}`;

export type TabTitles = Record<Language, string>;

/** Both tab titles for a page, or null when the page sets its own (home, stories, matches, players). */
export function pageTitles(pathname: string): TabTitles | null {
  const page = PAGE_TITLES[pathname.replace(/\/+$/, "") || "/"];
  return page ? { en: withBrand(page.en), he: withBrand(translate("he", page.he)) } : null;
}
