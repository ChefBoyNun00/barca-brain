// Alerts sent as web push: kick-off reminder, lineups, goals, full time, and breaking news.
// The live match job (src/server/live) sends the match ones, the hourly news job the news ones.

export const ALERT_KINDS = ["kickoff", "lineup", "goal", "result"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** The reminder goes out when kick-off is less than this far away. */
export const KICKOFF_LEAD_MINUTES = 60;

/**
 * A result alert is only sent for a match that kicked off this recently, so switching the job on
 * (or a long outage) never floods people with old results.
 */
export const RESULT_WINDOW_HOURS = 6;

/**
 * Breaking news: a story newly picked up, and either official or run by this many outlets. Match
 * reports are left out, because the match alerts already say it.
 */
export const NEWS_ALERT_CATEGORIES = ["transfers", "injuries", "club"] as const;
export const NEWS_ALERT_MIN_OUTLETS = 5;
/** Older than this and it is not breaking. */
export const NEWS_ALERT_FRESH_HOURS = 6;
export const NEWS_ALERTS_PER_DAY = 3;
/** No news alerts from 23:00 to 08:00 in Israel. */
export const NEWS_ALERT_HOURS = { from: 8, until: 23 } as const;

/** Hosts a browser's push service can have. Anything else is refused, so the sender never posts to a stranger's address. */
export const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
] as const;
/** Suffixes for push services with many sub-hosts (Windows, Apple's regional hosts). */
export const PUSH_HOST_SUFFIXES = [".notify.windows.com", ".push.apple.com"] as const;

export const MAX_ENDPOINT_LENGTH = 1000;

/** How many subscribe or unsubscribe calls one address may make per window. A real person makes one or two. */
export const SUBSCRIBE_LIMIT = 10;
export const SUBSCRIBE_WINDOW_MS = 60 * 60_000;
