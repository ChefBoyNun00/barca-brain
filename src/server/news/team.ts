import { WOMENS_LEAGUE, WOMENS_PREFIX, WOMENS_TEAM } from "@/config/news";

/** What one report says about itself, before we touched it. */
type Report = { originalHeadline: string; originalSnippet: string | null; outlet: string };

const saysWomens = (report: Report) =>
  WOMENS_TEAM.test(`${report.originalHeadline} ${report.originalSnippet ?? ""} ${report.outlet}`);

/**
 * True when at least half the coverage is about the women's team. Half, not any: a men's story often
 * mentions the women in passing, and labelling it wrongly is as bad as not labelling.
 */
export function isWomensStory(reports: Report[]): boolean {
  return reports.length > 0 && reports.filter(saysWomens).length * 2 >= reports.length;
}

/**
 * One report on its own: its headline and outlet, or the women's league named in the summary. A men's
 * match report that mentions "el femenino" in passing must not be labelled.
 */
export function isWomensReport(report: Report): boolean {
  return (
    WOMENS_TEAM.test(`${report.originalHeadline} ${report.outlet}`) ||
    WOMENS_LEAGUE.test(report.originalSnippet ?? "")
  );
}

/** A headline about the women's team must say so, whatever the model wrote. */
export function nameWomen(headline: string): string {
  return /women|femen/i.test(headline) ? headline : `${WOMENS_PREFIX}${headline}`;
}
