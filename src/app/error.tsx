"use client";

import { useEffect } from "react";
import { useT } from "@/i18n/language";

type ErrorPageProps = { error: unknown; retry: () => void };

export default function ErrorPage({ error, retry }: ErrorPageProps) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="ov-plain flex flex-1 items-center justify-center p-4" data-ground="night">
      <section className="ov-card max-w-md text-center">
        <h1 className="text-2xl font-bold text-heading">{t("error.title")}</h1>
        <p className="mt-2 text-secondary">{t("error.note")}</p>
        <button type="button" onClick={() => retry()} className="ov-btn mt-6" data-primary>
          {t("error.retry")}
        </button>
      </section>
    </main>
  );
}
