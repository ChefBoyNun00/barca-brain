"use client";

import { useEffect, useState } from "react";
import { ordinal } from "@/i18n/dictionary";
import { useLanguage } from "@/i18n/language";
import { prefersCalm } from "@/components/motion/calm";

type CountUpProps = {
  value: number;
  suffix?: string;
  /** Writes the number as 1st / 1r, in the visitor's language. */
  ordinalSuffix?: boolean;
  durationMs?: number;
};

/** Counts up to the value on load. The real number is in the page first, so nothing depends on JS. */
export function CountUp({
  value,
  suffix = "",
  ordinalSuffix = false,
  durationMs = 1100,
}: CountUpProps) {
  const language = useLanguage();
  const written = ordinalSuffix ? ordinal(language, value).slice(String(value).length) : suffix;
  const [shown, setShown] = useState(value);

  useEffect(() => {
    // A league position doesn't count up: "0th" and "0st" aren't places anyone can finish.
    if (ordinalSuffix) return;
    if (prefersCalm()) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      // Ease out: fast at the start, settling on the real number.
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs, ordinalSuffix]);

  // Screen readers get the final number as plain text; the ticking digits are hidden from them.
  // (aria-label on a bare span is ignored by some screen readers, which then read the count mid-way.)
  return (
    <span>
      <span className="sr-only">{`${value}${written}`}</span>
      <span aria-hidden="true">
        {shown}
        {written}
      </span>
    </span>
  );
}
