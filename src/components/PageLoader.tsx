"use client";

import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";

/**
 * What a page shows while its data arrives: the crest, breathing quietly. It fills the screen, so
 * the footer stays out of sight until there is a page above it. "night" is for pages that open
 * dark, so nothing flashes pale first. Quick loads finish before the crest even appears.
 */
export function PageLoader({ label = "loading", tone = "page" }: { label?: TextKey; tone?: "page" | "night" }) {
  const t = useT();
  return (
    <div role="status" aria-label={t(label)} className="page-loader" data-tone={tone}>
      <Image src={BARCA_CREST_URL} alt="" width={72} height={72} unoptimized />
    </div>
  );
}
