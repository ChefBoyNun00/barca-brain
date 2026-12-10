import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { FOTMOB_SHOWN } from "@/config/match-room";
import { BroadcastPage } from "@/features/insights/BroadcastPage";
// TODO(debt): insights.css still holds the old match-centre rules — the broadcast page only needs its
// pitch, face, crest and explainer pieces — prune it with a compiled-CSS check (see the memory note on
// verifying CSS after bulk edits), not by hand-deleting blocks.
import "@/features/insights/insights.css";
import "@/features/insights/broadcast.css";

export const metadata: Metadata = {
  title: "Insights · Barça Brain",
  description: "Match night: how to beat the next opponent, who is in form, the coach's fingerprints and how Barça concede.",
};

export default function InsightsRoute() {
  // Built from FotMob's data, so it is not there while that is switched off.
  if (!FOTMOB_SHOWN) notFound();
  return (
    <>
      <SiteNav />
      <main className="flex-1 pb-16" data-ground="night">
        <Suspense fallback={<PageLoader tone="night" />}>
          <BroadcastPage />
        </Suspense>
      </main>
    </>
  );
}
