"use client";

import { OUTLET_PHOTOS_SHOWN } from "@/config/news";
import { useState, type ReactNode } from "react";

/**
 * The outlet's own photo for a story, loaded straight from the outlet (no copy is kept), with the
 * outlet credited. If the outlet's server refuses it or it is gone, the fallback shows instead,
 * so a story never sits under a broken image. While OUTLET_PHOTOS_SHOWN is off it always does, and
 * the browser never contacts the outlet.
 */
export function OutletPhoto({
  src,
  credit,
  fallback,
  priority = false,
}: {
  src: string;
  /** Shown on the photo, e.g. "Photo: Mundo Deportivo". */
  credit: ReactNode;
  fallback: ReactNode;
  /** The lead photo loads straight away; the rest wait until they are near the screen. */
  priority?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  if (!OUTLET_PHOTOS_SHOWN || broken) return <>{fallback}</>;
  return (
    <figure className="rd-photo">
      {/* A plain img on purpose: these come from many outlets' servers, and next/image would
          need every host listed. Lazy-loaded, sized by CSS, no referrer sent to the outlet. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        // A photo can fail before the app starts and nobody hears the error: check once on arrival.
        ref={(img) => {
          if (img?.complete && img.naturalWidth === 0) setBroken(true);
        }}
      />
      {credit && <figcaption className="rd-credit">{credit}</figcaption>}
    </figure>
  );
}
