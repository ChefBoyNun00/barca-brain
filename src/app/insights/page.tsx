import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { BrainPage } from "@/features/insights/brain/BrainPage";
import "@/features/insights/insights.css";
import "@/features/insights/brain/brain.css";
import "@/features/insights/brain/dossier.css";
import "@/features/insights/brain/stage.css";

export const metadata: Metadata = {
  title: "Insights · Barça Brain",
  description: "Who this Barça is: identity, game plan, pain points, match-winners and the next opponents, from every result this season.",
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
