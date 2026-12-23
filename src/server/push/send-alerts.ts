import type { SeasonMatch } from "@/domain/home";
import type { Language } from "@/i18n/dictionary";
import type { Db } from "@/server/db/client";
import {
  claimAlert,
  listSubscriptions,
  removeSubscription,
  sentAlertKeys,
  type PushSubscriptionRow,
} from "@/server/db/queries/push-subscriptions";
import { alertMessage, type AlertMessage } from "./alert-text";
import { dueAlerts } from "./due-alerts";

/** "gone" means the browser push service says this subscription no longer exists (HTTP 404 or 410). */
export type SendOutcome = "sent" | "gone" | "failed";
export type SendPush = (subscription: PushSubscriptionRow, message: AlertMessage) => Promise<SendOutcome>;

export type AlertRunSummary = { due: number; sent: number; gone: number; failed: number };

/**
 * Sends every due alert to every subscriber. An alert is claimed in the database before it is
 * sent, so two overlapping runs cannot both send it: at most once, never twice.
 */
export async function runAlerts(args: {
  db: Db;
  matches: readonly SeasonMatch[];
  send: SendPush;
  now: Date;
  lineupsOut?: ReadonlySet<string>;
}): Promise<AlertRunSummary> {
  const { db, matches, send, now, lineupsOut } = args;
  const summary: AlertRunSummary = { due: 0, sent: 0, gone: 0, failed: 0 };

  const due = dueAlerts(matches, await sentAlertKeys(db), now, lineupsOut);
  if (due.length === 0) return summary;
  const subscriptions = await listSubscriptions(db);

  for (const { match, kind, detail } of due) {
    if (!(await claimAlert(db, match.id, kind, detail))) continue;
    summary.due += 1;
    await sendToAll(db, subscriptions, send, summary, (language) => alertMessage(kind, match, language));
  }
  return summary;
}

/** At most this many sends at once: a goal reaches everyone quickly without flooding the push services. */
const SENDS_AT_ONCE = 20;

export async function sendToAll(
  db: Db,
  subscriptions: readonly PushSubscriptionRow[],
  send: SendPush,
  summary: AlertRunSummary,
  messageFor: (language: Language) => AlertMessage,
): Promise<void> {
  for (let start = 0; start < subscriptions.length; start += SENDS_AT_ONCE) {
    await Promise.all(
      subscriptions.slice(start, start + SENDS_AT_ONCE).map(async (subscription) => {
        const outcome = await send(subscription, messageFor(subscription.language));
        summary[outcome] += 1;
        if (outcome === "gone") await removeSubscription(db, subscription.endpoint);
      }),
    );
  }
}
