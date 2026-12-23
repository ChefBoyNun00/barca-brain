"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { SITE_LOGO_LARGE_URL, INTRO_STORAGE_KEY } from "@/config/display";
import { SITE_NAME, SITE_SLOGAN } from "@/config/site";
import { CrestRing } from "./CrestRing";

/** How long the crest has the screen, counted from when the visit began, then the fade out. */
const SHOW_MS = 1600;
const FADE_MS = 500;
/** On a slow connection the app starts late: the crest still gets this long before it leaves. */
const MIN_AFTER_START_MS = 400;

type Phase = "show" | "out" | "gone";

/**
 * The first thing on a visit: the crest and the club's words, on plain night. Plays once
 * per visit. A click or any key skips it. Visitors who asked for less motion never see it.
 */
export function IntroSplash() {
  const [phase, setPhase] = useState<Phase>("show");

  useEffect(() => {
    const seen = document.documentElement.dataset.intro === "seen";
    let leave: number | undefined;
    const fadeOut = () => {
      setPhase("out");
      leave = window.setTimeout(() => setPhase("gone"), seen ? 0 : FADE_MS);
    };
    const timer = window.setTimeout(
      fadeOut,
      seen ? 0 : Math.max(MIN_AFTER_START_MS, SHOW_MS - performance.now()),
    );
    const skip = () => {
      window.clearTimeout(timer);
      fadeOut();
    };
    window.addEventListener("keydown", skip, { once: true });
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Without storage it simply plays again on the next load.
    }
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(leave);
      window.removeEventListener("keydown", skip);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div className="intro" data-phase={phase} aria-hidden="true" onClick={() => setPhase("out")}>
      <div className="intro-crest">
        <CrestRing />
        <Image src={SITE_LOGO_LARGE_URL} alt="" width={128} height={139} unoptimized priority />
      </div>
      <p className="intro-name" dir="ltr">{SITE_NAME}</p>
      <p className="intro-word">{SITE_SLOGAN}</p>
    </div>
  );
}
