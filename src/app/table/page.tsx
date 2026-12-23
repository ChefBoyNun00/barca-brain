import type { Metadata } from "next";
import { PageLoad } from "@/components/PageLoad";
import { SiteNav } from "@/components/SiteNav";
import { TablePage } from "@/features/table/TablePage";

export const metadata: Metadata = {
  title: "The table · Casa Barça",
  description: "Where Barça stand in the league.",
};

export default function TableRoute() {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <PageLoad>
          <TablePage />
        </PageLoad>
      </main>
    </>
  );
}
