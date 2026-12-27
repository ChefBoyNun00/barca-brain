"use client";

import { Suspense, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { LOADER_AGAIN_MS, LOADER_HOLD_MS } from "@/config/motion";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useServerWords } from "@/i18n/language";
import { isIntroUp } from "./IntroSplash";
import { LoaderCurtain, placeOf, type CurtainPlace } from "./LoaderCurtain";
import { PageLoader } from "./PageLoader";
import { prefersCalm } from "@/components/motion/calm";

/**
 * The clock starts when the loading screen is really drawn: a busy page can take a while to get
 * there. A tab in the background draws nothing, so a plain timer makes sure the page still comes.
 */
function animationTime(ms: number): Promise<void> {
  return new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done, ms));
    setTimeout(done, ms * 2);
  });
}

type Showing = {
  /** Counts the times this page showed its loading screen, so an old one never touches a new one. */
  round: number;
  until: Promise<void>;
  place: CurtainPlace;
  curtain: "closed" | "open" | "gone";
};

/**
 * A page's data, with the loading screen until it arrives. Once that screen shows, it stays long
 * enough for the crest to come together, and then opens into the page. A page that is ready at once
 * never shows it, and never waits. Neither do visitors who asked for less motion, nor the server.
 * Back on a page seen before, the crest is there whole and opens much sooner.
 */
export function PageLoad({ label, children }: { label?: TextKey; children: ReactNode }) {
  // Set once the loading screen is up.
  const [showing, setShowing] = useState<Showing>();
  const begin = (loader: HTMLElement) => {
    if (prefersCalm()) return;
    // The opening screen has its own crest over everything, and waits for the page itself.
    if (isIntroUp()) return;
    const place = placeOf(loader);
    if (!place) return;
    const round = showing ? showing.round + 1 : 0;
    const until = animationTime(round > 0 ? LOADER_AGAIN_MS : LOADER_HOLD_MS);
    setShowing({ round, until, place, curtain: "closed" });
  };
  const open = useCallback((round: number) => {
    setShowing((now) => (now?.round === round && now.curtain === "closed" ? { ...now, curtain: "open" } : now));
  }, []);
  const finish = useCallback((round: number) => {
    setShowing((now) => (now?.round === round ? { ...now, curtain: "gone" } : now));
  }, []);
  const isCovered = showing !== undefined && showing.curtain !== "gone";
  return (
    <>
      <Suspense fallback={<PageLoader label={label} onShow={begin} isCovered={isCovered} />}>
        <ContentLanguage />
        {children}
        {showing && <Arrival after={showing.until} round={showing.round} onReady={open} />}
      </Suspense>
      {isCovered && (
        <LoaderCurtain
          key={showing.round}
          round={showing.round}
          place={showing.place}
          isOpen={showing.curtain === "open"}
          onDone={finish}
        />
      )}
    </>
  );
}

/**
 * Says which language this content is in. The server sends English, and content that arrives late
 * turns Hebrew a moment after it lands: the opening screen waits for that (IntroSplash), and what
 * comes after this mark stays out of sight until then (globals.css). So it must come first.
 */
function ContentLanguage() {
  return <span hidden data-content-lang={useLanguage()} data-server-words={useServerWords()} />;
}

type ArrivalProps = { after: Promise<void>; round: number; onReady: (round: number) => void };

/**
 * Keeps the page back until its time. Then it waits until the page has really been drawn under the
 * curtain, and opens it: building a page can take a slow phone a moment, and the crest should not
 * start to move in the middle of that. The mark stays, and tells the page not to fade in as well.
 */
function Arrival({ after, round, onReady }: ArrivalProps) {
  use(after);
  useEffect(() => {
    const ready = () => onReady(round);
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(ready);
    });
    // A tab in the background draws nothing.
    const timer = setTimeout(ready, LOADER_HOLD_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [round, onReady]);
  return <span hidden data-opened="" />;
}
