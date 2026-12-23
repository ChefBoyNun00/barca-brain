"use client";

import { useEffect } from "react";
import { CREST_PARTS } from "./crest/parts";

/**
 * Fetches the loading screen's crest once the first page has settled, so it is there the moment
 * someone opens another page.
 */
export function LoaderWarmup() {
  useEffect(() => {
    const fetchCrest = () => {
      for (const { src } of CREST_PARTS.flatMap(({ face, edge }) => [face, edge])) {
        const picture = new Image();
        picture.fetchPriority = "low";
        picture.src = src;
        // Unpacked ahead of time too, so the first moment is not late. If it fails, the loader fetches it itself.
        picture.decode().catch(() => {});
      }
    };
    if (document.readyState === "complete") {
      fetchCrest();
      return;
    }
    window.addEventListener("load", fetchCrest, { once: true });
    return () => window.removeEventListener("load", fetchCrest);
  }, []);

  return null;
}
