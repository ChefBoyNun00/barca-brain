import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { PRIVACY } from "@/config/legal";
import { LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy · Barça Brain",
  description: "What Barça Brain keeps about you, which is almost nothing.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter flex-1 pt-10 pb-16">
        <LegalPage text={PRIVACY} />
      </main>
    </>
  );
}
