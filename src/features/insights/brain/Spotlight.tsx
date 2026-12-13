"use client";

// The pointer's light on the page's cards: the tile under the mouse leans towards it and catches
// a soft glow. Desktop pointers only, and nothing moves for visitors who ask for less motion.

import { useEffect } from "react";
import { MOTION } from "@/config/motion";

export function Spotlight({ root, selector }: { root: string; selector: string }) {
  useEffect(() => {
    const host = document.querySelector<HTMLElement>(root);
    if (!host || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let current: HTMLElement | null = null;
    const rest = () => {
      current?.style.removeProperty("--rx");
      current?.style.removeProperty("--ry");
      current = null;
    };
    const move = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest<HTMLElement>(selector) ?? null;
      if (card !== current) rest();
      if (!card) return;
      current = card;
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      card.style.setProperty("--rx", `${((0.5 - y) * MOTION.cardTiltDegrees).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((x - 0.5) * MOTION.cardTiltDegrees).toFixed(2)}deg`);
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", rest);
    return () => {
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", rest);
      rest();
    };
  }, [root, selector]);
  return null;
}
