"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { INTRO_STORAGE_KEY } from "@/config/display";
import { INTRO_MAX_MS, LOADER_EXIT_MS, LOADER_HOLD_MS } from "@/config/motion";
import { LoaderStage } from "./LoaderStage";

/** "open": the crest bursts open into the page. "skip": someone tapped, so it only fades, at once. */
type Phase = "show" | "open" | "skip" | "gone";

/** The opening screen covers the whole window, so its stage is the window. */
const WHOLE_WINDOW = {
  "--stage-top": "0px",
  "--ground-top": "0px",
  "--stage-height": "100svh",
  "--leave": `${LOADER_EXIT_MS}ms`,
} as CSSProperties;

const isSeen = () => document.documentElement.dataset.intro === "seen";

/** Still over the page: the page's own loading screen then has nothing to show. */
export function isIntroUp(): boolean {
  return !isSeen() && document.querySelector('.intro[data-phase="show"]') !== null;
}

/** How far the crest is, in ms. It stands at 0 until its pictures are there (see layout.tsx). */
function flownFor(intro: HTMLElement | null): number {
  return Number(intro?.querySelector(".crest-sway")?.getAnimations()[0]?.currentTime ?? 0);
}

/** The page is in the visitor's language, and nothing on it is still showing a loading screen. */
function isPageReady(): boolean {
  const { lang, dataset } = document.documentElement;
  if (dataset.langPending) return false;
  const contents = document.querySelectorAll<HTMLElement>("[data-content-lang]");
  if ([...contents].some((content) => content.dataset.contentLang !== lang)) return false;
  const loaders = document.querySelectorAll(".page-loader, .loader-curtain:not(.intro)");
  return [...loaders].every((loader) => loader.getClientRects().length === 0);
}

/**
 * The first thing on a visit: the same 3D crest as between pages (LoaderStage), over the whole
 * window. It sways until the page behind it is ready, then opens into it. Plays once per visit.
 * A tap or any key skips it. Visitors who asked for less motion never see it.
 */
export function IntroSplash() {
  const [phase, setPhase] = useState<Phase>("show");
  const root = useRef<HTMLDivElement>(null);
  const leave = (how: "open" | "skip") => setPhase((now) => (now === "show" ? how : now));

  useEffect(() => {
    if (isSeen()) {
      const timer = setTimeout(() => setPhase("gone"));
      return () => clearTimeout(timer);
    }
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Without storage it simply plays again on the next load.
    }
    const startedAt = performance.now();
    let frame = 0;
    const watch = setInterval(() => {
      if (performance.now() - startedAt > INTRO_MAX_MS) {
        clearInterval(watch);
        leave("skip");
      } else if (flownFor(root.current) >= LOADER_HOLD_MS && isPageReady()) {
        clearInterval(watch);
        // Two frames, so the page is drawn before the crest starts to move away.
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => leave("open"));
        });
      }
    }, 50);
    const skip = () => leave("skip");
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      clearInterval(watch);
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  // In case the animation's end never comes, as in a tab in the background.
  useEffect(() => {
    if (phase !== "open" && phase !== "skip") return;
    const timer = setTimeout(() => setPhase("gone"), LOADER_EXIT_MS * 2);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div
      ref={root}
      className="loader-curtain intro"
      data-phase={phase}
      data-open={phase === "open" || undefined}
      aria-hidden="true"
      style={WHOLE_WINDOW}
      onClick={() => leave("skip")}
      onAnimationEnd={({ animationName }) => {
        if (animationName === "leaveCloser" || animationName === "introSkip") setPhase("gone");
      }}
    >
      <LoaderStage />
    </div>
  );
}
