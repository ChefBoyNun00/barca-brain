"use client";

import Image from "next/image";
import { useState } from "react";

/** A club crest, or nothing when we have none: the club's name is always written nearby. */
export function Crest({ url, size, fit = false }: { url: string | null; size: number; fit?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return null;
  return (
    <Image
      className="ins-crest"
      src={url}
      alt=""
      width={size}
      height={size}
      // `fit`: the surrounding frame sets the size (it shrinks on phones), not this element.
      style={fit ? undefined : { width: size, height: size }}
      unoptimized
      onError={() => setFailed(true)}
    />
  );
}
