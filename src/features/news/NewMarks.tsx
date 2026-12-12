"use client";

import { useT } from "@/i18n/language";
import { useNewSince, useRememberVisit } from "./visit";

/** "5 new since your last visit". Nothing on a first visit, or when nothing is new. */
export function NewCount({ times }: { times: Date[] }) {
  const t = useT();
  const since = useNewSince();
  useRememberVisit();
  const count = since === null ? 0 : times.filter((time) => time.getTime() > since).length;
  if (count === 0) return null;
  return (
    <p className="nf-new-count">
      <span className="nf-pulse" aria-hidden="true" />
      {count === 1 ? t("news.newSinceOne") : t("news.newSince", { count })}
    </p>
  );
}

/** A small "New" on a story that broke after the reader's last visit. */
export function NewMark({ at }: { at: Date }) {
  const t = useT();
  const since = useNewSince();
  if (since === null || at.getTime() <= since) return null;
  return <span className="nf-new">{t("news.new")}</span>;
}
