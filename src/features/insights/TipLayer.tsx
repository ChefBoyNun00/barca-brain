"use client";

// The Insights page's interactive layer, one component for the whole page:
// - popups: any element with data-tip opens a card on hover (mouse), focus (keyboard) or tap
//   (phone); a tap elsewhere or Escape closes it;
// - motion: charts marked data-anim draw in when they scroll into view, and the big numbers
//   count up once. With "reduce motion" set, nothing moves and everything shows at once.
// The page itself stays a server component; this only reads its markup.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isTextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayTeam, formatMatchDate } from "../home/format";
import { personName } from "./Person";
import type { TipPayload } from "./tip";

type Open = { payload: TipPayload; rect: DOMRect; pinned: boolean };

const CARD_WIDTH = 240;
const GAP = 10;

function parse(element: Element): TipPayload | null {
  try {
    return JSON.parse(element.getAttribute("data-tip") ?? "") as TipPayload;
  } catch {
    return null;
  }
}

/** Count a number up from zero, keeping its sign, decimals and suffix ("+5.9", "74%", "3.10"). */
function countUp(element: HTMLElement) {
  const text = element.textContent ?? "";
  const match = /^([+−-]?)(\d+(?:\.(\d+))?)(.*)$/.exec(text.trim());
  if (!match) return;
  const [, sign = "", digits = "0", decimals = "", rest = ""] = match;
  const target = Number(digits);
  if (!Number.isFinite(target) || target === 0) return;
  const places = decimals.length;
  const start = performance.now();
  const duration = 700;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    element.textContent = `${sign}${(target * eased).toFixed(places)}${rest}`;
    if (t < 1) requestAnimationFrame(step);
    else element.textContent = text;
  };
  requestAnimationFrame(step);
}

export function TipLayer() {
  const [open, setOpen] = useState<Open | null>(null);
  const openRef = useRef<Open | null>(null);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const t = useT();
  const language = useLanguage();

  // Popups.
  useEffect(() => {
    const root = document.querySelector(".bc");
    if (!root) return;
    const target = (event: Event) => (event.target instanceof Element ? event.target.closest("[data-tip]") : null);
    const show = (element: Element, pinned: boolean) => {
      const payload = parse(element);
      if (payload) setOpen({ payload, rect: element.getBoundingClientRect(), pinned });
    };
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const element = target(event);
      if (element && !openRef.current?.pinned) show(element, false);
    };
    const onOut = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || openRef.current?.pinned) return;
      const element = target(event);
      const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest("[data-tip]") : null;
      if (element && element !== next) setOpen(null);
    };
    const onClick = (event: MouseEvent) => {
      const element = target(event);
      if (element) show(element, true);
      else setOpen(null);
    };
    const onFocus = (event: FocusEvent) => {
      const element = target(event);
      if (element) show(element, false);
    };
    const onBlur = () => {
      if (!openRef.current?.pinned) setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    const onScroll = () => setOpen(null);
    root.addEventListener("pointerover", onOver as EventListener);
    root.addEventListener("pointerout", onOut as EventListener);
    document.addEventListener("click", onClick);
    root.addEventListener("focusin", onFocus as EventListener);
    root.addEventListener("focusout", onBlur);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      root.removeEventListener("pointerover", onOver as EventListener);
      root.removeEventListener("pointerout", onOut as EventListener);
      document.removeEventListener("click", onClick);
      root.removeEventListener("focusin", onFocus as EventListener);
      root.removeEventListener("focusout", onBlur);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Motion: draw charts in and count numbers up as they come into view.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".bc");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (typeof IntersectionObserver === "undefined") return;
    root.dataset.motion = "";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target as HTMLElement;
          observer.unobserve(element);
          element.dataset.in = "";
          if (element.classList.contains("bc-big-num")) countUp(element);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    root.querySelectorAll("[data-anim], .bc-big-num").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  if (!open) return null;
  const { payload, rect } = open;
  const width = Math.min(CARD_WIDTH, window.innerWidth - 2 * GAP);
  const left = Math.min(Math.max(GAP, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - GAP);
  const below = rect.top < 180;
  const style = below
    ? { left, width, top: rect.bottom + GAP }
    : { left, width, bottom: window.innerHeight - rect.top + GAP };

  const heading = payload.person
    ? personName(payload.person, language)
    : payload.team
      ? t("tip.vs", { team: displayTeam(payload.team, language) })
      : payload.title && isTextKey(payload.title)
        ? t(payload.title, payload.titleVars)
        : null;

  // Drawn on the body, above every layer of the page; its colours are its own for that reason.
  return createPortal(
    <div className="an-tip" role="tooltip" style={style} data-below={below ? "" : undefined}>
      {heading && (
        <p className="an-tip-head">
          <bdi>{heading}</bdi>
        </p>
      )}
      {(payload.score || payload.date) && (
        <p className="an-tip-sub">
          {payload.score && <bdi className="an-tip-score">{formatScore(language, payload.score[0], payload.score[1])}</bdi>}
          {payload.score && payload.date && " · "}
          {payload.date && <bdi>{formatMatchDate(new Date(payload.date), language)}</bdi>}
        </p>
      )}
      {payload.rows && payload.rows.length > 0 && (
        <dl className="an-tip-rows">
          {payload.rows
            .filter(([key]) => isTextKey(key))
            .map(([key, value]) => (
              <div key={key}>
                <dt>{t(key)}</dt>
                <dd>
                  {typeof value === "string" ? (
                    <bdi dir="ltr">{value}</bdi>
                  ) : isTextKey(value.k) ? (
                    t(value.k)
                  ) : null}
                </dd>
              </div>
            ))}
        </dl>
      )}
      {payload.note && isTextKey(payload.note) && <p className="an-tip-note">{t(payload.note, payload.noteVars)}</p>}
    </div>,
    document.body,
  );
}
