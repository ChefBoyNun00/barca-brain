"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useT } from "@/i18n/language";

/**
 * Shown instead of the chat while Ask Blaugrana is not open to everyone (ASK_IS_OPEN in
 * src/config/ai.ts). Says what it will be, and sends the reader to the news meanwhile.
 */
export function AskSoon() {
  const t = useT();
  return (
    <div className="ask-soon">
      <span className="ask-soon-badge">{t("ask.soon.badge")}</span>
      <h2 className="ask-soon-title">{t("ask.soon.title")}</h2>
      <p className="ask-soon-body">{t("ask.soon.body")}</p>
      <Link href="/news" className="btn-primary">
        {t("ask.soon.cta")}
        <Icon name="arrow" className="icon icon-flip" />
      </Link>
    </div>
  );
}
