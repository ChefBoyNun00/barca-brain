"use client";

import Image from "next/image";
import Link from "next/link";
import { BARCA_CREST_URL, CLUB_LINKS } from "@/config/display";
import { SECTIONS } from "@/config/sections";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { Icon } from "./Icon";

const CLUB_LABELS: Record<(typeof CLUB_LINKS)[number]["id"], TextKey> = {
  site: "footer.site",
  tickets: "footer.tickets",
  shop: "footer.shop",
  video: "footer.video",
};

/** The foot of every page: the app's pages, the official club, and the small print. */
export function SiteFooter() {
  const t = useT();
  return (
    <footer className="site-foot">
      <div className="page-gutter">
        <div className="site-foot-brand">
          <Link href="/" className="brand">
            <Image src={BARCA_CREST_URL} alt="" width={36} height={36} unoptimized />
            <span>Barça Brain</span>
          </Link>
          <p>{t("footer.tagline")}</p>
        </div>

        <nav aria-labelledby="foot-pages" className="site-foot-row">
          <h2 id="foot-pages">{t("footer.pages")}</h2>
          <ul>
            {SECTIONS.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>{t(label)}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="foot-club" className="site-foot-row">
          <h2 id="foot-club">{t("footer.official")}</h2>
          <ul>
            {CLUB_LINKS.map(({ id, href }) => (
              <li key={id}>
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {t(CLUB_LABELS[id])}
                  <span className="sr-only"> {t("footer.newTab")}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-foot-fine">
          <p>{t("footer.unofficial")}</p>
          <p className="site-foot-fine-links">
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
      </div>
    </footer>
  );
}
