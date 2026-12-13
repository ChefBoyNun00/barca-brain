"use client";

import Image from "next/image";
import Link from "next/link";
import { BARCA_CREST_URL } from "@/config/display";
import { useT } from "@/i18n/language";
import { Icon } from "./Icon";

/** The foot of every page: a quiet sign-off with the small print. The header already has the pages. */
export function SiteFooter() {
  const t = useT();
  return (
    <footer className="site-foot">
      <div className="page-gutter">
        <Link href="/" className="brand">
          <Image src={BARCA_CREST_URL} alt="" width={28} height={28} unoptimized />
          <span>Barça Brain</span>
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
        </p>
      </div>
    </footer>
  );
}
