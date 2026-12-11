"use client";

// The brain's moving parts: the live countdown to kick-off and the figures that count up when
// they come into view. Both start from the real, readable value (what the server rendered) and
// stay still for visitors who ask for reduced motion.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useT } from "@/i18n/language";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Countdown ---------- */

type Left = { days: number; hours: number; minutes: number; seconds: number } | null;

function timeLeft(kickoff: number, now: number): Left {
  const ms = kickoff - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86_400), hours: Math.floor((s % 86_400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

const two = (n: number) => String(n).padStart(2, "0");

/** One unit: the digits roll in each time they change. */
function Unit({ value, label }: { value: string; label: string }) {
  return (
    <span className="br-count-unit">
      <span className="br-count-digits" key={value}>
        {value}
      </span>
      <span className="br-count-label">{label}</span>
    </span>
  );
}

/** Days, hours, minutes and seconds to kick-off, ticking. Dashes until the page is live, so the
 * server and the browser never disagree about the time. */
/** The clock, to the second: one shared tick for every countdown on the page. */
function subscribeToSeconds(onTick: () => void) {
  const id = window.setInterval(onTick, 1000);
  return () => window.clearInterval(id);
}
const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;
const noClockOnServer = () => null;

export function Countdown({ kickoff }: { kickoff: string }) {
  const t = useT();
  const target = new Date(kickoff).getTime();
  const now = useSyncExternalStore(subscribeToSeconds, currentSecond, noClockOnServer);

  const left = now === null ? undefined : timeLeft(target, now);
  if (left === null) {
    return (
      <p className="br-count br-count-started">{t("brain.count.started")}</p>
    );
  }
  const show = (n: number | undefined) => (n === undefined ? "--" : two(n));
  return (
    <div
      className="br-count"
      role="timer"
      aria-label={
        left ? t("brain.count.aria", { days: left.days, hours: left.hours, minutes: left.minutes }) : undefined
      }
    >
      <span className="br-count-row" aria-hidden="true">
        <Unit value={show(left?.days)} label={t("brain.count.days")} />
        <Unit value={show(left?.hours)} label={t("brain.count.hours")} />
        <Unit value={show(left?.minutes)} label={t("brain.count.minutes")} />
        <Unit value={show(left?.seconds)} label={t("brain.count.seconds")} />
      </span>
    </div>
  );
}

/* ---------- Count-up ---------- */

const NUMBER = /\d+(?:\.\d+)?/;

/** The text's first number scaled by `progress`, with its own decimals. Only the first: in "1/27"
 * the 27 is what it is out of, and stays put. */
function scaled(text: string, progress: number): string {
  return text.replace(NUMBER, (match) => {
    const decimals = match.split(".")[1]?.length ?? 0;
    return (Number(match) * progress).toFixed(decimals);
  });
}

/**
 * A figure ("2.3", "0/7", "54%") that counts up from zero the first time it scrolls into view.
 * Already on screen when the page loads, or reduced motion: it simply shows the value.
 */
export function CountUp({ text, durationMs = 1100 }: { text: string; durationMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !("IntersectionObserver" in window)) return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    let frame = 0;
    setShown(scaled(text, 0));
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const step = (time: number) => {
          const p = Math.min(1, (time - start) / durationMs);
          // Exponential ease-out: fast, then settling on the value.
          const eased = p === 1 ? 1 : 1 - 2 ** (-10 * p);
          setShown(p === 1 ? text : scaled(text, eased));
          if (p < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      setShown(text);
    };
  }, [text, durationMs]);
  return (
    <span ref={ref} className="br-countup">
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
