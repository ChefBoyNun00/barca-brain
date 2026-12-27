"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { isAllowed, useAllowed } from "../privacy/consent";
import { scrubAnalyticsUrl } from "./scrub-url";

/**
 * Cleans each address before it leaves the browser. null means "don't send this one". The counting
 * script stays loaded until the next full page load, so a visitor who takes their yes back is
 * checked for here too.
 */
function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  if (!isAllowed("visits")) return null;
  const url = scrubAnalyticsUrl(event.url);
  return url ? { ...event, url } : null;
}

/**
 * Counts page views with Vercel Web Analytics, only for visitors who said yes: until then its
 * script is not even loaded. It sets no cookies and stores no personal data.
 * On localhost it only logs to the console; real counts start once Analytics is switched on
 * for the project in the Vercel dashboard.
 */
export function SiteAnalytics() {
  if (!useAllowed("visits")) return null;
  return <Analytics beforeSend={beforeSend} />;
}
