"use client";

import { useEffect, useState } from "react";
import { useScene } from "./stage-context";
import { prefersCalm } from "@/components/motion/calm";

const NUMBER = /\d+(?:\.\d+)?/;

/** The text's first number scaled by `progress`, with its own decimals. */
const scaled = (text: string, progress: number) =>
  text.replace(NUMBER, (match) => (Number(match) * progress).toFixed(match.split(".")[1]?.length ?? 0));

/**
 * A figure that counts up from zero each time its scene arrives, or its number
 * changes. The real value is what the server sends, and what a screen reader reads.
 */
export function SceneCount({ text, durationMs = 1300 }: { text: string; durationMs?: number }) {
  const { on } = useScene();
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!on || prefersCalm()) return;
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const p = Math.min(1, Math.max(0, (time - start) / durationMs));
      // Fast, then settling on the value.
      setShown(p === 1 ? null : scaled(text, 1 - 2 ** (-10 * p)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setShown(null);
    };
  }, [on, text, durationMs]);
  return (
    <>
      <span aria-hidden="true">{shown ?? text}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}
