"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { SITE_LOGO_LARGE_URL } from "@/config/display";
import { BACKDROPS } from "@/config/moments";
import { SITE_NAME } from "@/config/site";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { CrestRing } from "./CrestRing";

const PHOTO = { "--loader-photo": `url(${BACKDROPS.loader.camp.src})` } as CSSProperties;

/**
 * What a page shows while its data arrives: the crest, with blaugrana arcs running round it. It fills the screen, so
 * the footer stays out of sight until there is a page above it. The Camp Nou at night stands behind
 * the crest. Quick loads finish before the crest even appears.
 */
export function PageLoader({ label = "loading" }: { label?: TextKey }) {
  const t = useT();
  return (
    <div role="status" aria-label={t(label)} className="page-loader" style={PHOTO}>
      <span className="crest-loader">
        <CrestRing />
        <Image src={SITE_LOGO_LARGE_URL} alt="" width={72} height={78} unoptimized />
        <span className="loader-name" dir="ltr" aria-hidden="true">{SITE_NAME}</span>
      </span>
    </div>
  );
}
