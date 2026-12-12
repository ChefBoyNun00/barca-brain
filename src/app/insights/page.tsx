import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { BrainPage } from "@/features/insights/brain/BrainPage";
import "@/features/insights/insights.css";
import "@/features/insights/brain/brain.css";

export const metadata: Metadata = {
  title: "Insights · Barça Brain",
  description: "Barça's next matches broken down from every result this season, and where this Barça is strong and weak.",
};

export default function InsightsRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1 overflow-x-clip pb-16" data-ground="night">
        <Suspense fallback={<PageLoader tone="night" />}>
          <BrainPage />
        </Suspense>
      </main>
    </>
  );
}
