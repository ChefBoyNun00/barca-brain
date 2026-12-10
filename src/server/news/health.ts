import type { NewsFreshness } from "@/server/db/queries/news";

const HOUR_MS = 3_600_000;

/**
 * What is wrong with the news, in plain words, or nothing. The daily check prints these and fails,
 * so GitHub emails Daniel before fans notice yesterday's news.
 */
export function newsProblems(freshness: NewsFreshness, now: Date, staleAfterHours: number): string[] {
  const hoursAgo = (date: Date) => Math.round((now.getTime() - date.getTime()) / HOUR_MS);
  const problems: string[] = [];

  if (!freshness.newestFetchedAt) {
    problems.push("No news article has ever been read.");
  } else if (hoursAgo(freshness.newestFetchedAt) >= staleAfterHours) {
    problems.push(
      `No new article read for ${hoursAgo(freshness.newestFetchedAt)} hours: the news job is not running.`,
    );
  }

  if (freshness.oldestWaitingAt && hoursAgo(freshness.oldestWaitingAt) >= staleAfterHours) {
    problems.push(
      `An article has waited ${hoursAgo(freshness.oldestWaitingAt)} hours for its translation: ` +
        "check the Claude credit and key.",
    );
  }
  return problems;
}
