"use client";

// How the dossier moves as you scroll: a chapter's pictures play once when they first come into
// view, and a sticky rail says which chapter you are in. Both are extras: with no script, or for
// visitors who ask for reduced motion, everything is simply there.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n/language";
import type { TextKey } from "@/i18n/dictionary";

/** A chapter whose pictures animate in. It is only hidden first if it starts below the screen. */
export function Reveal({ id, className, labelledBy, children }: { id?: string; className?: string; labelledBy?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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

export type RailItem = { id: string; label: TextKey };

/** The chapter chips under the header. The current one lights up and is kept in view. */
export function Rail({ items }: { items: RailItem[] }) {
  const t = useT();
  const [current, setCurrent] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const nav = useRef<HTMLElement>(null);

  // The header's height differs between phone and desktop, so the rail measures it.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".hdr");
    if (!header || !nav.current) return;
    const root = nav.current.closest<HTMLElement>(".dz");
    const measure = () => {
      const pinned = getComputedStyle(header).position === "sticky";
      root?.style.setProperty("--dz-top", `${pinned ? header.offsetHeight : 0}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    // The chapter crossing a line a third of the way down the screen is the current one.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: "-33% 0px -66% 0px" },
    );
    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [items]);

  // Move only the rail sideways, never the page.
  useEffect(() => {
    const box = list.current;
    const chip = current ? box?.querySelector<HTMLElement>(`a[href="#${current}"]`) : null;
    if (!box || !chip) return;
    const delta = chip.getBoundingClientRect().left + chip.offsetWidth / 2 - (box.getBoundingClientRect().left + box.offsetWidth / 2);
    box.scrollBy({ left: delta, behavior: "smooth" });
  }, [current]);

  return (
    <nav ref={nav} className="dz-rail" aria-label={t("dossier.nav.label")}>
      <ol ref={list}>
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} aria-current={current === item.id ? "location" : undefined}>
              {t(item.label)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
