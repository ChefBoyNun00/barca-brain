import type { SeasonMatch } from "@/domain/home";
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
}): Promise<AlertRunSummary> {
  const { db, matches, send, now } = args;
  const summary: AlertRunSummary = { due: 0, sent: 0, gone: 0, failed: 0 };

  const due = dueAlerts(matches, await sentAlertKeys(db), now);
  if (due.length === 0) return summary;
  const subscriptions = await listSubscriptions(db);

  for (const { match, kind } of due) {
    if (!(await claimAlert(db, match.id, kind))) continue;
    summary.due += 1;
    for (const subscription of subscriptions) {
      const outcome = await send(subscription, alertMessage(kind, match, subscription.language));
      summary[outcome === "sent" ? "sent" : outcome] += 1;
      if (outcome === "gone") await removeSubscription(db, subscription.endpoint);
    }
  }
  return summary;
}
