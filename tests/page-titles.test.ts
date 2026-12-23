import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_TITLES, pageTitles } from "@/i18n/page-titles";

const APP = join(__dirname, "../src/app");
// Pages that choose their own tab title: home is only the brand; stories already use Hebrew
// headlines; a match and a player pass both titles from the page itself (DataTabTitle).
const OWN_TITLE = new Set(["/", "/news/[topic]", "/matches/[id]", "/squad/[id]"]);

function pagePaths(dir = APP, base = ""): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) return name === "page.tsx" ? [base || "/"] : [];
    return pagePaths(full, `${base}/${name}`);
  });
}

describe("browser tab titles", () => {
  it("covers every fixed page", () => {
    const missing = pagePaths().filter((path) => !OWN_TITLE.has(path) && !(path in PAGE_TITLES));
    expect(missing).toEqual([]);
  });

  it.each(Object.keys(PAGE_TITLES))("%s has a Hebrew title and an English one", (path) => {
    const titles = pageTitles(path)!;
    expect(titles.he).toMatch(/^[^A-Za-z]*[\u0590-\u05FF][^A-Za-z]* · Casa Barça$/);
    expect(titles.en).toMatch(/^[A-Za-zÇç' ]+ · Casa Barça$/);
  });

  it.each(Object.keys(PAGE_TITLES))("%s English title is the one the page sets", (path) => {
    const source = readFileSync(join(APP, path, "page.tsx"), "utf8");
    expect(source).toContain(`title: "${pageTitles(path)!.en}"`);
  });

  it("matches a trailing slash and leaves other pages alone", () => {
    expect(pageTitles("/matches/")).toEqual(pageTitles("/matches"));
    expect(pageTitles("/")).toBeNull();
    expect(pageTitles("/matches/abc")).toBeNull();
  });
});
