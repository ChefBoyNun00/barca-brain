"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useTransition, type ReactNode } from "react";
import { SWIPE } from "@/config/motion";
import { isCommitted, isSwipePage, pageBeside, readDirection } from "./swipe";

/** Which side the next page slides in from. Set by a swipe, read by the page that arrives. */
let arrivingFrom: "left" | "right" | null = null;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Things inside a page that already use a sideways finger: they keep it. */
function ownsSideways(target: EventTarget | null, page: HTMLElement): boolean {
  let element = target instanceof Element ? target : null;
  if (element?.closest("[data-no-swipe], input, textarea, select")) return true;
  for (; element && element !== page; element = element.parentElement) {
    if (element.scrollWidth <= element.clientWidth + 1) continue;
    const { overflowX } = getComputedStyle(element);
    if (overflowX === "auto" || overflowX === "scroll") return true;
  }
  return false;
}

function letGoOf(page: HTMLElement) {
  page.style.transition = "";
  page.style.transform = "";
  delete page.dataset.swiping;
}

/**
 * Wraps every page. Arriving by a link plays the curtain (CSS); arriving by a swipe slides the
 * page in from the side instead. On a phone, the main pages follow a sideways finger, and letting
 * go far or fast enough opens the neighbour from the top bar.
 *
 * It only moves this page's own <main>: the header stays put, and Next keeps visited pages hidden
 * in the document, so a search for "main" could find the wrong one. While a page is hidden React
 * stops its effects, so only the page on screen listens.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();

  // Before the first paint of every arrival, including a return to a page that slid away earlier.
  useLayoutEffect(() => {
    const wrapper = root.current;
    if (!wrapper) return;
    const page = wrapper.querySelector("main");
    if (page) letGoOf(page);
    if (arrivingFrom) wrapper.dataset.arriving = arrivingFrom;
    else delete wrapper.dataset.arriving;
    // Cleared a moment later, not now: in development React runs this effect twice.
    const timer = setTimeout(() => {
      arrivingFrom = null;
    });
    return () => clearTimeout(timer);
  }, []);

  // The change finished or failed and this page is still the one on screen: put it back.
  useEffect(() => {
    if (isLeaving) return;
    const page = root.current?.querySelector("main");
    if (page) letGoOf(page);
  }, [isLeaving]);

  useEffect(() => {
    const page = root.current?.querySelector("main");
    if (!page || !isSwipePage(window.location.pathname)) return;

    const pathname = window.location.pathname;
    let start: { id: number; x: number; y: number } | null = null;
    let trail: { x: number; at: number }[] = [];
    let sideways = false;
    let leaving = false;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const isRtl = () => document.documentElement.dir === "rtl";
    const fingerOf = (touches: TouchList) =>
      Array.from(touches).find((touch) => touch.identifier === start?.id);

    const slideBack = () => {
      page.style.transition = calm() ? "" : `transform ${SWIPE.settleMs}ms var(--ease-premium)`;
      page.style.transform = "translateX(0)";
      clearTimeout(settle);
      settle = setTimeout(() => letGoOf(page), SWIPE.settleMs);
    };

    const cancel = () => {
      if (sideways && !leaving) slideBack();
      start = null;
      sideways = false;
    };

    const onStart = (event: TouchEvent) => {
      if (leaving) return;
      // A second finger means a pinch, and a zoomed page is being panned.
      if (event.touches.length > 1 || (window.visualViewport?.scale ?? 1) > 1.01) return cancel();
      const touch = event.touches[0];
      if (!touch) return;
      const { clientX: x, clientY: y, identifier: id } = touch;
      if (x < SWIPE.edgePx || x > window.innerWidth - SWIPE.edgePx) return;
      if (ownsSideways(event.target, page)) return;
      start = { id, x, y };
      trail = [{ x, at: event.timeStamp }];
      sideways = false;
    };

    const onMove = (event: TouchEvent) => {
      const touch = start && fingerOf(event.touches);
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      if (!sideways) {
        const direction = readDirection(dx, touch.clientY - start.y);
        if (direction === "undecided") return;
        // A scroll, or a finger selecting text: not ours for the rest of this touch.
        if (direction === "other" || window.getSelection()?.isCollapsed === false) {
          start = null;
          return;
        }
        sideways = true;
        clearTimeout(settle);
        page.style.transition = "none";
        page.dataset.swiping = "";
        const target = pageBeside(pathname, dx, isRtl());
        if (target) router.prefetch(target);
      }
      trail.push({ x: touch.clientX, at: event.timeStamp });
      trail = trail.filter((point) => event.timeStamp - point.at <= SWIPE.speedWindowMs);
      const hasPage = pageBeside(pathname, dx, isRtl()) !== null;
      page.style.transform = `translateX(${hasPage ? dx : dx * SWIPE.resistance}px)`;
    };

    const onEnd = (event: TouchEvent) => {
      const touch = start && fingerOf(event.changedTouches);
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const from = trail.find((point) => event.timeStamp - point.at <= SWIPE.speedWindowMs);
      const speed = from ? (touch.clientX - from.x) / Math.max(1, event.timeStamp - from.at) : 0;
      const target = pageBeside(pathname, dx, isRtl());
      if (!sideways || !target || !isCommitted(dx, speed, window.innerWidth)) return cancel();

      start = null;
      sideways = false;
      leaving = true;
      arrivingFrom = dx < 0 ? "right" : "left";
      page.style.transition = calm() ? "" : `transform ${SWIPE.settleMs}ms ease-out`;
      page.style.transform = calm() ? "" : `translateX(${dx < 0 ? -100 : 100}%)`;
      startLeaving(() => router.push(target));
    };

    // Passive: scrolling never waits for this. touch-action on <main> (premium.css) is what stops
    // the page scrolling up and down during a sideways swipe.
    const passive = { passive: true } as const;
    page.addEventListener("touchstart", onStart, passive);
    page.addEventListener("touchmove", onMove, passive);
    page.addEventListener("touchend", onEnd, passive);
    page.addEventListener("touchcancel", cancel, passive);
    return () => {
      clearTimeout(settle);
      page.removeEventListener("touchstart", onStart);
      page.removeEventListener("touchmove", onMove);
      page.removeEventListener("touchend", onEnd);
      page.removeEventListener("touchcancel", cancel);
    };
  }, [router]);

  return (
    <div ref={root} className="page-enter">
      <div aria-hidden="true" className="curtain">
        <span className="curtain-band" />
      </div>
      {children}
    </div>
  );
}
