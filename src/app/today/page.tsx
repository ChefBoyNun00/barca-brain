import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { NEWS_BRIEFING_FRESH_HOURS } from "@/config/news";
import { SITE_DESCRIPTION, SITE_NAME } from "@/config/site";
import { getTodayData } from "@/features/today/get-today-data";
import { briefingInLanguage, israelIsoDay, israelShortDate } from "@/features/today/today";
import { TodayView } from "@/features/today/TodayView";
import { translate } from "@/i18n/dictionary";

/** The link preview is in Hebrew, like the rest of the site's, and carries the day's headline. */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { now, briefing } = await getTodayData();
  const hebrew = briefingInLanguage(briefing, "he", now, NEWS_BRIEFING_FRESH_HOURS);
  const shareTitle = `${translate("he", "today.title")} · ${israelShortDate(now)}`;
  const shareDescription = hebrew?.headline ?? SITE_DESCRIPTION;
  const imagePath = `/card/today?day=${israelIsoDay(now)}`;
  const image = { url: imagePath, width: 1200, height: 630, alt: shareTitle };
  return {
    title: "Barça today · Barça Brain",
    description: "The day's Barça news in a minute, and the next match.",
    openGraph: {
      title: shareTitle,
      description: shareDescription,
      images: [image],
      siteName: SITE_NAME,
      locale: "he_IL",
      type: "article",
    },
    twitter: { card: "summary_large_image", title: shareTitle, description: shareDescription, images: [imagePath] },
  };
}

async function Today() {
  await connection();
  const { now, briefing, nextMatch } = await getTodayData();
  return <TodayView now={now} briefing={briefing} nextMatch={nextMatch} />;
}

export default function TodayPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter today-page flex-1 pt-10 pb-16">
        <Suspense fallback={<PageLoader />}>
          <Today />
        </Suspense>
      </main>
    </>
  );
}
