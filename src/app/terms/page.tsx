import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { TERMS } from "@/config/legal";
import { LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use · Casa Barça",
  description: "The terms for using Casa Barça, an unofficial fan site.",
};

export default function TermsPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter ov-plain flex-1 pt-10 pb-16" data-ground="night">
        <LegalPage text={TERMS} />
      </main>
    </>
  );
}
