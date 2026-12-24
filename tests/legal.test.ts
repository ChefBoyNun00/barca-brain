import { describe, expect, it } from "vitest";
import { ACCESSIBILITY, LEGAL_UPDATED, PRIVACY, TERMS, type LegalPageText, type Words } from "@/config/legal";
import { SITEMAP_PATHS } from "@/config/site";
import { translate } from "@/i18n/dictionary";

const HEBREW_LETTER = /[א-ת]/;

function allWords(page: LegalPageText): Words[] {
  return [
    page.title,
    page.intro,
    page.contact,
    ...page.sections.flatMap((section) => [section.heading, ...section.paragraphs, ...(section.items ?? [])]),
  ];
}

describe("the small-print pages", () => {
  const pages = { PRIVACY, TERMS, ACCESSIBILITY };

  it.each(Object.entries(pages))("%s has every line in English and in Hebrew", (_, page) => {
    for (const words of [...allWords(page), LEGAL_UPDATED]) {
      expect(words.en.trim()).not.toBe("");
      expect(words.he).toMatch(HEBREW_LETTER);
      expect(words.en).not.toMatch(HEBREW_LETTER);
    }
  });

  it("never describe Ask, which left the app on 13 December 2026", () => {
    const lines = Object.values(pages).flatMap(allWords);
    const credits = { en: translate("en", "credits.privacyNote"), he: translate("he", "credits.privacyNote") };
    for (const words of [...lines, credits]) {
      expect(words.en).not.toMatch(/\bAsk\b/);
      expect(words.he).not.toMatch(/בלאוגרנה|\bAsk\b/);
    }
  });

  it("list what the browser really keeps: the time of the last news visit, and no cookie", () => {
    const kept = PRIVACY.sections.find((section) => section.heading.en === "What your own browser keeps");
    const items = (kept?.items ?? []).map((item) => item.en).join("\n");
    expect(items).toContain("when you last opened the news");
    expect(items).not.toMatch(/cookie/i);
  });

  it("are listed for search engines", () => {
    expect(SITEMAP_PATHS).toEqual(expect.arrayContaining(["/privacy", "/terms", "/accessibility"]));
  });
});
