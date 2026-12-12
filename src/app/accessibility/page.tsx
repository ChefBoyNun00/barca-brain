import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { ACCESSIBILITY } from "@/config/legal";
import { LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = {
  title: "Accessibility statement · Barça Brain",
  description: "How Barça Brain works for fans with disabilities, and how to reach us.",
};

export default function AccessibilityPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter flex-1 pt-10 pb-16">
        <LegalPage text={ACCESSIBILITY} />
      </main>
    </>
  );
}
