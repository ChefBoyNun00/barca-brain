import type { Metadata } from "next";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { SeasonPage } from "@/features/season/SeasonPage";

export const metadata: Metadata = {
  title: "Weave the ending · Casa Barça",
  description: "Decide the rest of the league season and see where it leads.",
};

export default function SeasonRoute() {
  return (
    <>
      <SiteNav />
      <main className="ov-plain flex-1 pb-16" data-ground="night">
        <PageLoad>
          <SeasonPage />
        </PageLoad>
      </main>
    </>
  );
}
