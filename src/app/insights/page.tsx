import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { InsightsPage } from "@/features/insights/view/InsightsPage";
import "@/features/insights/view/insights-view.css";
import "@/features/insights/view/deck.css";

export const metadata: Metadata = {
  title: "Insights · Casa Barça",
  description:
    "Barça in numbers: the chances in the next match, the latest matches up close, player ratings, the title race and who wins them games.",
};

export default function InsightsRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1 overflow-x-clip" data-ground="night">
        <Suspense fallback={<PageLoader />}>
          <InsightsPage />
        </Suspense>
      </main>
    </>
  );
}
