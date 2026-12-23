import type { Metadata } from "next";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { MatchesPage } from "@/features/matches/MatchesPage";

export const metadata: Metadata = {
  title: "Matches · Casa Barça",
  description: "Every Barça result and fixture this season.",
};

export default function MatchesRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <PageLoad label="loading.matches">
          <MatchesPage />
        </PageLoad>
      </main>
    </>
  );
}
