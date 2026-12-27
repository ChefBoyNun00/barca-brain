import type { Metadata } from "next";
import { SiteNav } from "@/components/SiteNav";
import { ACCESSIBILITY } from "@/config/legal";
import { DisplayPanel } from "@/features/accessibility/DisplayPanel";
import { LegalPage } from "@/features/legal/LegalPage";

export const metadata: Metadata = {
  title: "Accessibility statement · Casa Barça",
  description: "How Casa Barça works for fans with disabilities, and how to reach us.",
};

export default function AccessibilityPage() {
  return (
    <>
      <SiteNav />
      <main className="page-gutter ov-plain flex-1 pt-10 pb-16" data-ground="night">
        <DisplayPanel />
        <LegalPage text={ACCESSIBILITY} />
      </main>
    </>
  );
}
