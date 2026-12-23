"use client";

import Image from "next/image";
import Link from "next/link";
import { BACKDROPS } from "@/config/moments";
import { useT } from "@/i18n/language";

/**
 * The two pages the phone's tab bar has no room for, one tap away, like the shortcut row in the
 * club's own app. Wide screens have both in the header, so the row is hidden there.
 */
export function QuickLinks() {
  const t = useT();
  return (
    <nav className="ql" aria-label={t("home.explore")}>
      <Link href="/squad" className="ql-link">
        <span className="ql-cloth" />
        <span className="ql-name">{t("nav.squad")}</span>
      </Link>
      <Link href="/club" className="ql-link">
        <Image src={BACKDROPS.club.culers.src} alt="" fill sizes="50vw" />
        <span className="ql-name">{t("nav.club")}</span>
      </Link>
    </nav>
  );
}
