import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { TablePage } from "@/features/table/TablePage";

export const metadata: Metadata = {
  title: "The table · Barça Brain",
  description: "Where Barça stand in the league.",
};

export default function TableRoute() {
  return (
    <>
      <SiteNav />
      <main className="gl-main flex-1" data-ground="night">
        <Suspense fallback={<PageLoader tone="night" />}>
          <TablePage />
        </Suspense>
      </main>
    </>
  );
}
