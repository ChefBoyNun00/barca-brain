import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { T } from "@/i18n/language";
import { NewsPage } from "@/features/news/NewsPage";
import { TodayDate } from "@/features/news/TodayDate";

export const metadata: Metadata = {
  title: "Today at Barça · Barça Brain",
  description:
    "The Barça stories that matter, summarised, in two editions: the world's press and Israel's own.",
};

export default function News({ searchParams }: PageProps<"/news">) {
  return (
    <>
      <SiteNav />
      <main className="page-gutter rd-page flex-1 pb-16" data-ground="night">
        {/* The masthead, on the same night as the lead story under it: the date and the name. */}
        <header className="rd-masthead" data-surface="dark">
          <p className="eyebrow">
            {/* Today's date must be worked out per visit, not frozen into the prerendered page. */}
            <Suspense fallback={null}>
              <TodayDate />
            </Suspense>
          </p>
          <h1 className="rd-masthead-title">
            <T k="news.title" />
          </h1>
        </header>
        <Suspense fallback={<PageLoader label="loading.news" tone="night" />}>
          <NewsPage searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
