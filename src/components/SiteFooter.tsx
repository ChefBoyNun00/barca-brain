"use client";

import Image from "next/image";
import Link from "next/link";
import { DISPLAY_OPTIONS_ID } from "@/config/accessibility";
import { SITE_LOGO_URL } from "@/config/display";
import { PRIVACY_CHOICES_ID } from "@/config/privacy";
import { useT } from "@/i18n/language";
import { Icon } from "./Icon";

/** The foot of every page: a quiet sign-off with the small print. The header already has the pages. */
export function SiteFooter() {
  const t = useT();
  return (
    <footer className="site-foot">
      <div className="page-gutter">
        <Link href="/" className="brand">
          <Image src={SITE_LOGO_URL} alt="" width={28} height={30} unoptimized />
          <span>Casa Barça</span>
        </Link>
        <p className="site-foot-note">{t("footer.unofficial")}</p>
        <p className="site-foot-links">
          <a href="/calendar.ics">
            <Icon name="calendar" />
            {t("footer.calendar")}
          </a>
          <Link href="/credits">{t("footer.credits")}</Link>
          <Link href="/privacy">{t("footer.privacy")}</Link>
          <Link href="/terms">{t("footer.terms")}</Link>
          <Link href="/accessibility">{t("footer.accessibility")}</Link>
          <Link href={`/accessibility#${DISPLAY_OPTIONS_ID}`}>{t("display.title")}</Link>
          <Link href={`/privacy#${PRIVACY_CHOICES_ID}`}>{t("choices.title")}</Link>
        </p>
      </div>
    </footer>
  );
}
