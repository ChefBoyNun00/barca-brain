"use client";

import { useEffect } from "react";
import { SiteNav } from "@/components/SiteNav";
import { useT } from "@/i18n/language";
import "@/features/news/news.css";
import "@/features/news/news-glass.css";

type ErrorPageProps = { error: unknown; retry: () => void };

/** The news would not load: say so on the same night ground, with the way to try again. */
export default function NewsError({ error, retry }: ErrorPageProps) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <>
      <SiteNav />
      <main className="page-gutter nf-page flex-1" data-ground="night">
        <section className="nf-error" data-surface="dark">
          <h1 className="nf-cover-title">{t("error.title")}</h1>
          <p className="nf-cover-summary">{t("error.note")}</p>
          <button type="button" className="nf-read" onClick={() => retry()}>
            {t("error.retry")}
          </button>
        </section>
      </main>
    </>
  );
}
