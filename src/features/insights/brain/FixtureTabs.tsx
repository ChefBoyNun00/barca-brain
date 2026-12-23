"use client";

// The switch between Barça's next matches. Every breakdown is rendered on the server; this only
// shows one at a time. Arrow keys move between the tabs (mirrored in Hebrew), Home and End jump.

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useLanguage, useT } from "@/i18n/language";

export function FixtureTabs({
  tabs,
  panels,
}: {
  tabs: ReactNode[];
  panels: ReactNode[];
}) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const t = useT();
  const rtl = useLanguage() === "he";

  const select = (index: number) => {
    const next = (index + tabs.length) % tabs.length;
    setActive(next);
    buttons.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) select(active + 1);
    else if (event.key === back) select(active - 1);
    else if (event.key === "Home") select(0);
    else if (event.key === "End") select(tabs.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <div className="iv-tabs" role="tablist" aria-label={t("brain.tabs.label")} onKeyDown={onKeyDown}>
        {tabs.map((tab, index) => (
          <button
            key={index}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            id={`${base}-tab-${index}`}
            type="button"
            role="tab"
            className="iv-tab"
            aria-selected={index === active}
            aria-controls={`${base}-panel-${index}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {tab}
          </button>
        ))}
      </div>
      {panels.map((panel, index) => (
        <div
          key={index}
          id={`${base}-panel-${index}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${index}`}
          className="iv-panel"
          hidden={index !== active}
          tabIndex={0}
        >
          {panel}
        </div>
      ))}
    </>
  );
}
