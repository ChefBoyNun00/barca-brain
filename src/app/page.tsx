import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { HomeDashboard } from "@/features/home/HomeDashboard";

export default function Home() {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <PageLoad label="loading.season">
          <HomeDashboard />
        </PageLoad>
      </main>
    </>
  );
}
