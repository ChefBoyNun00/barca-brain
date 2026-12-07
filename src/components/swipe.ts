import { SWIPE } from "@/config/motion";
import { SECTIONS } from "@/config/sections";

const PAGES = SECTIONS.filter((section) => section.inBar).map((section) => section.href);

/** A main page you can swipe from. Inside a story or a match a swipe does nothing. */
export const isSwipePage = (pathname: string) => PAGES.includes(pathname);

/**
 * The page a sideways move leads to, or null past either end. Dragging the page away to the left
 * uncovers whatever sits to its right: the next page in English, the previous one in Hebrew,
 * where the top bar runs right to left.
 */
export function pageBeside(pathname: string, dx: number, rtl: boolean): string | null {
  const at = PAGES.indexOf(pathname);
  if (at === -1 || dx === 0) return null;
  const step = dx < 0 !== rtl ? 1 : -1;
  return PAGES[at + step] ?? null;
}

/** What the finger is doing so far. "undecided" until it has travelled far enough to tell. */
export function readDirection(dx: number, dy: number): "undecided" | "sideways" | "other" {
  if (Math.hypot(dx, dy) < SWIPE.lockPx) return "undecided";
  return Math.abs(dx) > Math.abs(dy) * SWIPE.lockRatio ? "sideways" : "other";
}

/** Whether letting go here changes the page. speed is signed like dx, in px per ms. */
export function isCommitted(dx: number, speed: number, width: number): boolean {
  if (Math.abs(dx) > width * SWIPE.commitShare) {
    // Far enough, unless the finger was already flicking back.
    return !(Math.abs(speed) > SWIPE.flickSpeed && Math.sign(speed) !== Math.sign(dx));
  }
  return (
    Math.abs(dx) > SWIPE.flickPx &&
    Math.abs(speed) > SWIPE.flickSpeed &&
    Math.sign(speed) === Math.sign(dx)
  );
}
