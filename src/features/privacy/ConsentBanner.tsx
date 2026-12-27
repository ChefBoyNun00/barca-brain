"use client";

import Link from "next/link";
import { PRIVACY_CHOICES_ID } from "@/config/privacy";
import { useT } from "@/i18n/language";
import { ALLOW_ALL, REFUSE_ALL, saveConsent, useConsent } from "./consent";
import "./privacy.css";

/**
 * The privacy question, shown until it is answered. "No" and "Yes" are the same size and one tap
 * each, and nothing optional runs before a yes. It never blocks the page: no answer means no.
 */
export function ConsentBanner() {
  const t = useT();
  if (useConsent() !== "ask") return null;
  return (
    <section className="consent" aria-labelledby="consent-title">
      <h2 id="consent-title" className="consent-title">
        {t("consent.title")}
      </h2>
      <p>{t("consent.body")}</p>
      <div className="consent-actions">
        <button type="button" className="ov-btn" onClick={() => saveConsent(REFUSE_ALL)}>
          {t("consent.refuse")}
        </button>
        <button type="button" className="ov-btn" onClick={() => saveConsent(ALLOW_ALL)}>
          {t("consent.allow")}
        </button>
        <Link href={`/privacy#${PRIVACY_CHOICES_ID}`} className="consent-more">
          {t("consent.choose")}
        </Link>
      </div>
    </section>
  );
}
