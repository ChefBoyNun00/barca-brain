import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { T } from "@/i18n/language";
import { NewsPage } from "@/features/news/NewsPage";
import { TodayDate } from "@/features/news/TodayDate";
import { newsSerif } from "@/features/news/news-fonts";
import "@/features/news/news.css";
import "@/features/news/news-glass.css";
import "@/features/news/news-fm.css";

export const metadata: Metadata = {
  title: "Today at Barça · Casa Barça",
  description:
    "The Barça stories that matter, summarised, in two editions: the world's press and Israel's own.",
};

export default function News({ searchParams }: PageProps<"/news">) {
  return (
    <>
      <SiteNav />
      <main className={`page-gutter nf-page flex-1 ${newsSerif.variable}`} data-ground="night">
        <header className="nf-masthead" data-surface="dark">
          <h1 className="nf-masthead-title">
            <T k="news.title" />
          </h1>
          <p className="nf-masthead-date">
            {/* Today's date must be worked out per visit, not frozen into the prerendered page. */}
            <Suspense fallback={null}>
              <TodayDate />
            </Suspense>
          </p>
          <p className="ai-label">
            <T k="news.aiLabel" />
          </p>
        </header>
        <PageLoad label="loading.news">
          <NewsPage searchParams={searchParams} />
        </PageLoad>
      </main>
    </>
  );
}
