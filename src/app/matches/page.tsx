import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { MatchesPage } from "@/features/matches/MatchesPage";

export const metadata: Metadata = {
  title: "Matches · Barça Brain",
  description: "Every Barça result and fixture this season.",
};

export default function MatchesRoute() {
  return (
    <>
      <SiteNav />
      <main className="gl-main flex-1" data-ground="night">
        <Suspense fallback={<PageLoader label="loading.matches" tone="night" />}>
          <MatchesPage />
        </Suspense>
      </main>
    </>
  );
}
