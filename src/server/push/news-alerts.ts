import { DISPLAY_TIME_ZONE } from "@/config/display";
import {
  NEWS_ALERT_CATEGORIES,
  NEWS_ALERT_FRESH_HOURS,
  NEWS_ALERT_HOURS,
  NEWS_ALERT_MIN_OUTLETS,
  NEWS_ALERTS_PER_DAY,
} from "@/config/push";
import { translate } from "@/i18n/dictionary";
import type { Db } from "@/server/db/client";
import { claimNewsAlert, countNewsAlertsSince, getBreakingStories } from "@/server/db/queries/news-alerts";
import { listSubscriptions } from "@/server/db/queries/push-subscriptions";
import { sendToAll, type AlertRunSummary, type SendPush } from "./send-alerts";

const DAY_MS = 86_400_000;

/** Whether a news alert may go out now, on the clock in Israel. */
export function isNewsAlertHour(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: DISPLAY_TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(now),
  );
  return hour >= NEWS_ALERT_HOURS.from && hour < NEWS_ALERT_HOURS.until;
}

/** Sends the biggest breaking story nobody was told about. One a run at most, a few a day. */
export async function runNewsAlerts(args: { db: Db; send: SendPush; now: Date }): Promise<AlertRunSummary> {
  const { db, send, now } = args;
  const summary: AlertRunSummary = { due: 0, sent: 0, gone: 0, failed: 0 };
  if (!isNewsAlertHour(now)) return summary;
  if ((await countNewsAlertsSince(db, new Date(now.getTime() - DAY_MS))) >= NEWS_ALERTS_PER_DAY) return summary;

  const [story] = await getBreakingStories(db, {
    freshHours: NEWS_ALERT_FRESH_HOURS,
    minOutlets: NEWS_ALERT_MIN_OUTLETS,
    categories: NEWS_ALERT_CATEGORIES,
    now,
  });
  if (!story || !(await claimNewsAlert(db, story.topic, now))) return summary;
  summary.due = 1;
  await sendToAll(db, await listSubscriptions(db), send, summary, (language) => ({
    title: translate(language, "alerts.news.title"),
    body: language === "he" ? story.headlineHe : story.headline,
    url: `/news/${encodeURIComponent(story.topic)}`,
    tag: `news-${story.topic}`,
  }));
  return summary;
}
