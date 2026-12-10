import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { TERMS } from "@/config/legal";
import { LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use · Barça Brain",
  description: "The terms for using Barça Brain, an unofficial fan site.",
};

export default function TermsPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter flex-1 pt-10 pb-16">
        <LegalPage text={TERMS} />
      </main>
    </>
  );
}
