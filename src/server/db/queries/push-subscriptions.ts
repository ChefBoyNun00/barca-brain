import { z } from "zod";
import { ALERT_KINDS, type AlertKind } from "@/config/push";
import type { Language } from "@/i18n/dictionary";
import type { Db } from "../client";

export type PushSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth: string;
  language: Language;
};

/**
 * Saves a subscription, replacing any earlier one for the same browser. The web app's role has no
 * table access, only this database function.
 */
export async function saveSubscription(db: Db, row: PushSubscriptionRow): Promise<void> {
  await db.query(`select save_push_subscription($1, $2, $3, $4)`, [
    row.endpoint,
    row.p256dh,
    row.auth,
    row.language,
  ]);
}

/** The web app's way to drop a subscription, through the database function. */
export async function unsubscribeBrowser(db: Db, endpoint: string): Promise<void> {
  await db.query(`select remove_push_subscription($1)`, [endpoint]);
}

/** For the sender job (ingest role), which may delete directly. */
export async function removeSubscription(db: Db, endpoint: string): Promise<void> {
  await db.query(`delete from push_subscriptions where endpoint = $1`, [endpoint]);
}

const rowSchema = z.object({
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
  language: z.enum(["en", "he"]),
});

/** For the sender job, which runs on the ingest role. */
export async function listSubscriptions(db: Db): Promise<PushSubscriptionRow[]> {
  const { rows } = await db.query(`select endpoint, p256dh, auth, language from push_subscriptions`);
  return z.array(rowSchema).parse(rows);
}

export async function sentAlertKeys(db: Db): Promise<Set<string>> {
  const { rows } = await db.query(`select fixture_id, kind, detail from sent_alerts`);
  const parsed = z.array(z.object({ fixture_id: z.string(), kind: z.enum(ALERT_KINDS), detail: z.string() })).parse(rows);
  return new Set(parsed.map((row) => `${row.fixture_id}:${row.kind}:${row.detail}`));
}

/** True if this call claimed the alert. False means another run already did, so skip it. */
export async function claimAlert(db: Db, fixtureId: string, kind: AlertKind, detail = ""): Promise<boolean> {
  const { rows } = await db.query(
    `insert into sent_alerts (fixture_id, kind, detail) values ($1, $2, $3)
     on conflict do nothing returning fixture_id`,
    [fixtureId, kind, detail],
  );
  return rows.length === 1;
}
