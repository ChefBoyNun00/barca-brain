import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { BroadcastPage } from "@/features/insights/BroadcastPage";
import "@/features/insights/insights.css";
import "@/features/insights/broadcast.css";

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
          <BroadcastPage />
        </Suspense>
      </main>
    </>
  );
}
