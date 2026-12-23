"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { NewsEdition } from "@/config/news";
import { Icon, IsraelFlag } from "@/components/Icon";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { editionsInOrder } from "./news-edition";

const TABS: Record<NewsEdition, { label: TextKey; note: TextKey; flag: ReactNode }> = {
  world: { label: "edition.world", note: "edition.worldNote", flag: <Icon name="globe" /> },
  israel: { label: "edition.israel", note: "edition.israelNote", flag: <IsraelFlag /> },
};

/** The two editions of the news, as two big tabs, the reader's own first. */
export function EditionSwitch({ value }: { value: NewsEdition }) {
  const t = useT();
  const editions = editionsInOrder(useLanguage());
  return (
    <nav aria-label={t("edition.label")} className="edition-switch">
      {editions.map((edition) => (
        <Link
          key={edition}
          href={`/news?edition=${edition}`}
          className="edition-tab"
          data-edition={edition}
          aria-current={edition === value ? "page" : undefined}
          scroll={false}
        >
          <span className="edition-flag" aria-hidden="true">
            {TABS[edition].flag}
          </span>
          <span className="edition-label">{t(TABS[edition].label)}</span>
          <span className="edition-note">{t(TABS[edition].note)}</span>
        </Link>
      ))}
    </nav>
  );
}
