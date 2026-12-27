"use client";

// How a page moves as you scroll: a chapter's pictures play once when they first come into view.
// It is an extra: with no script, or for visitors who ask for reduced motion, everything is simply there.

import { useEffect, useRef, type ReactNode } from "react";
import { prefersCalm } from "@/components/motion/calm";

/** A chapter whose pictures animate in. It is only hidden first if it starts below the screen. */
export function Reveal({ id, className, labelledBy, children }: { id?: string; className?: string; labelledBy?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || prefersCalm()) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.armed = "";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        el.dataset.seen = "";
        observer.disconnect();
      },
      // A fifth of a screen in, whatever the chapter's height: a tall one never needs a share of itself.
      { rootMargin: "0px 0px -20% 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      delete el.dataset.armed;
    };
  }, []);
  return (
    <section ref={ref} id={id} className={className} aria-labelledby={labelledBy}>
      {children}
    </section>
  );
}
