import type { Metadata } from "next";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { SquadPage } from "@/features/squad/SquadPage";

export const metadata: Metadata = {
  title: "The squad · Casa Barça",
  description: "Every Barça player and their season.",
};

export default function SquadRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <PageLoad>
          <SquadPage />
        </PageLoad>
      </main>
    </>
  );
}
