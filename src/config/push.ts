// Match alerts: a kick-off reminder and the full-time result, sent as web push.
// Not goal alerts: the football feed carries no events, and the score lands after the 15-minute refresh.

export const ALERT_KINDS = ["kickoff", "result"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

/** The reminder goes out when kick-off is less than this far away. */
export const KICKOFF_LEAD_MINUTES = 60;

/**
 * A result alert is only sent for a match that kicked off this recently, so switching the job on
 * (or a long outage) never floods people with old results.
 */
export const RESULT_WINDOW_HOURS = 6;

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
