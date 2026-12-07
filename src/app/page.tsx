import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { HomeDashboard } from "@/features/home/HomeDashboard";

export default function Home() {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <Suspense fallback={<PageLoader label="loading.season" tone="night" />}>
          <HomeDashboard />
        </Suspense>
      </main>
    </>
  );
}
