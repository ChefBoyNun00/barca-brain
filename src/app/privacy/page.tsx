import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { PRIVACY } from "@/config/legal";
import { LegalPage } from "@/features/legal/LegalPage";
import { PrivacyChoices } from "@/features/privacy/PrivacyChoices";

export const metadata: Metadata = {
  title: "Privacy · Casa Barça",
  description: "What Casa Barça keeps about you, and how to say no or delete it.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter ov-plain flex-1 pt-10 pb-16" data-ground="night">
        <LegalPage text={PRIVACY} />
        <PrivacyChoices />
      </main>
    </>
  );
}
