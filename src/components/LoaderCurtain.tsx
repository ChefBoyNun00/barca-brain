"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { LOADER_EXIT_MS } from "@/config/motion";
import { LoaderStage } from "./LoaderStage";

/** Where the loading screen lies, in px from the top of the page. */
export type CurtainPlace = {
  top: number;
  /** Its dark ground may start lower than its stage, under a page title or photo. */
  groundTop: number;
  height: number;
};

export function placeOf(loader: HTMLElement): CurtainPlace | null {
  const stage = loader.querySelector(".loader-stage")?.getBoundingClientRect();
  if (!stage) return null;
  // Counted from the top of the page: a new page is about to be scrolled there.
  const ground = Math.max(stage.top, loader.getBoundingClientRect().top);
  return { top: stage.top + window.scrollY, groundTop: ground - stage.top, height: stage.height };
}

type Props = {
  /** After the first round on a page, the crest is whole from the start. */
  round: number;
  place: CurtainPlace;
  isOpen: boolean;
  onDone: (round: number) => void;
};

/**
 * The moving loading screen. It lies over the page, in <body>, so the page can be built and shown
 * underneath without disturbing it: the crest goes on swaying until the page is ready. Then it
 * opens, its four parts sweep past you to the corners, and the finished page is there.
 */
export function LoaderCurtain({ round, place, isOpen, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);

  // Next keeps the page you left in the document, hidden. This lies outside it, so it hides itself.
  // Whoever comes back finds the page, not the rest of an animation they walked away from. (In
  // development React takes effects away and puts them straight back: that is not leaving.)
  const leftAt = useRef<number>(null);
  useLayoutEffect(() => {
    const curtain = root.current;
    if (!curtain) return;
    if (leftAt.current !== null && performance.now() - leftAt.current > 50) {
      onDone(round);
      return;
    }
    curtain.hidden = false;
    return () => {
      curtain.hidden = true;
      leftAt.current = performance.now();
    };
  }, [round, onDone]);

  // In case the animation's end never comes, as in a tab in the background.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => onDone(round), LOADER_EXIT_MS * 2);
    return () => clearTimeout(timer);
  }, [isOpen, round, onDone]);

  const style = {
    "--stage-top": `${place.top}px`,
    "--ground-top": `${place.groundTop}px`,
    "--stage-height": `${place.height}px`,
    "--leave": `${LOADER_EXIT_MS}ms`,
  } as CSSProperties;

  return createPortal(
    <div
      ref={root}
      className="loader-curtain"
      data-again={round > 0 || undefined}
      data-open={isOpen || undefined}
      data-titled={place.groundTop > 0 || undefined}
      style={style}
      onAnimationEnd={(event) => {
        if (event.animationName === "leaveCloser") onDone(round);
      }}
    >
      <LoaderStage />
    </div>,
    document.body,
  );
}
