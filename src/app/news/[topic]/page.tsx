import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { getStoryData } from "@/features/news/get-story-data";
import { StoryPage } from "@/features/news/StoryPage";
import { headlineOf, hebrewHeadlineOf, hebrewStandfirstOf, standfirstOf } from "@/features/news/stories";
import { newsSerif } from "@/features/news/news-fonts";
import "@/features/news/news.css";
import "@/features/news/news-glass.css";
import "@/features/news/news-fm.css";

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  const data = await getStoryData(topic);
  if (!data) return { title: "Story not found · Barça Brain" };
  // Hebrew first, like the rest of the link previews (see layout.tsx): stories are shared in Israel.
  const title = hebrewHeadlineOf(data.story) ?? headlineOf(data.story);
  const description = hebrewStandfirstOf(data.story) ?? standfirstOf(data.story) ?? undefined;
  // Our own picture, never the outlet's photo: a link preview would copy it to other sites.
  const images = ["/og-he.jpg"];
  return {
    title: `${title} · Barça Brain`,
    description,
    openGraph: { title, description, images, siteName: "Barça Brain", locale: "he_IL", type: "article" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

async function Story({ params }: Props) {
  const { topic } = await params;
  return <StoryPage topic={topic} />;
}

export default function NewsStory({ params }: Props) {
  return (
    <>
      <SiteNav />
      <main className={`page-gutter nf-page flex-1 ${newsSerif.variable}`} data-ground="night">
        <Suspense fallback={<PageLoader label="loading.story" tone="night" />}>
          <Story params={params} />
        </Suspense>
      </main>
    </>
  );
}
