"use client";

import Image from "next/image";
import { useState } from "react";
import { useLanguage } from "@/i18n/language";
import { initialsOf, personName } from "./Person";

/**
 * A round player photo, or his initials when there is no free photo (or it fails to load).
 * The name is always written beside it, so the picture itself is decorative.
 */
export function Face({ name, photo, size, tone }: { name: string; photo: string | null; size: number; tone?: "opponent" }) {
  const [failed, setFailed] = useState(false);
  const language = useLanguage();
  if (!photo || failed) {
    return (
      <span
        aria-hidden="true"
        className="ins-face ins-face-initials"
        data-tone={tone}
        style={{ width: size, height: size, fontSize: size * 0.36 }}
      >
        {initialsOf(personName(name, language))}
      </span>
    );
  }
  return (
    <Image
      className="ins-face"
      src={photo}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      unoptimized
      onError={() => setFailed(true)}
    />
  );
}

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
