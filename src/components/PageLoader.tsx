"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { LOADER_PHOTO_URL, SITE_LOGO_LARGE_URL } from "@/config/display";
import { SITE_NAME } from "@/config/site";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { CrestRing } from "./CrestRing";

const PHOTO = { "--loader-photo": `url(${LOADER_PHOTO_URL})` } as CSSProperties;

/**
 * What a page shows while its data arrives: the crest, with blaugrana arcs running round it. It fills the screen, so
 * the footer stays out of sight until there is a page above it. "night" is for pages that open
 * dark, so nothing flashes pale first, and they get a photo of the corner flag behind the crest. Quick loads finish before the crest even appears.
 */
export function PageLoader({ label = "loading", tone = "page" }: { label?: TextKey; tone?: "page" | "night" }) {
  const t = useT();
  return (
    <div role="status" aria-label={t(label)} className="page-loader" data-tone={tone} style={PHOTO}>
      <span className="crest-loader">
        <CrestRing />
        <Image src={SITE_LOGO_LARGE_URL} alt="" width={72} height={78} unoptimized />
        <span className="loader-name" dir="ltr" aria-hidden="true">{SITE_NAME}</span>
      </span>
    </div>
  );
}
