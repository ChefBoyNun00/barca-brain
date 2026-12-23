"use client";

import { useLayoutEffect, useRef } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { LoaderStage } from "./LoaderStage";

type Props = {
  label?: TextKey;
  onShow?: (loader: HTMLElement) => void;
  /** The curtain shows the crest instead: this only keeps the room. */
  isCovered?: boolean;
};

/**
 * What a page shows while its data arrives: four parts of the crest fly in from the four corners
 * and lock together into the 3D logo, over the name and the slogan. The finished crest keeps
 * swaying for as long as the page needs. Use it through PageLoad, which gives it time to finish.
 */
export function PageLoader({ label = "loading", onShow, isCovered = false }: Props) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  // Only when it first shows: it starts the clock.
  useLayoutEffect(() => {
    if (root.current) onShow?.(root.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={root} role="status" aria-label={t(label)} className="page-loader">
      {/* The empty stage still says where the next curtain goes. */}
      {isCovered ? <span className="loader-stage" /> : <LoaderStage />}
    </div>
  );
}
