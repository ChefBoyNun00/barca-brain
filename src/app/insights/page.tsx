import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { InsightsPage } from "@/features/insights/InsightsPage";
import "@/features/insights/insights.css";

export const metadata: Metadata = {
  title: "Insights · Barça Brain",
  description: "How Barça play: form, tactics, players, the coach and the next opponent, in numbers.",
};

export default function InsightsRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1 pb-16">
        <Suspense fallback={<PageLoader />}>
          <InsightsPage />
        </Suspense>
      </main>
    </>
  );
}
