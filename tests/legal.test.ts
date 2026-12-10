import { describe, expect, it } from "vitest";
import { ACCESSIBILITY, LEGAL_UPDATED, PRIVACY, TERMS, type LegalPageText, type Words } from "@/config/legal";
import { SITEMAP_PATHS } from "@/config/site";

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

  it("are listed for search engines", () => {
    expect(SITEMAP_PATHS).toEqual(expect.arrayContaining(["/privacy", "/terms", "/accessibility"]));
  });
});
