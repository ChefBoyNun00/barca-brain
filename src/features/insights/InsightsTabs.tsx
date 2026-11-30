"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";

export type InsightsTab = { id: string; label: TextKey; panel: ReactNode };

/**
 * The page's tabs. Every panel is rendered on the server; this only shows one at a time. The
 * open tab lives in the address (#shape, #players…), so a link can open the right one.
 * Keyboard: arrow keys move between tabs, as in any tab list.
 */
export function InsightsTabs({ tabs }: { tabs: InsightsTab[] }) {
  const t = useT();
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (tabs.some((tab) => tab.id === id)) setActive(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  const choose = (id: string) => {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
  };

  const onKey = (event: KeyboardEvent, index: number) => {
    const rtl = document.documentElement.dir === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    const tab = tabs[next];
    if (!tab) return;
    choose(tab.id);
    buttons.current[next]?.focus();
  };

  return (
    <div className="ins-tabs">
      <div className="ins-tablist page-gutter" role="tablist" aria-label={t("tac.tabs")}>
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            id={`tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={active === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            className="ins-tab"
            onClick={() => choose(tab.id)}
            onKeyDown={(event) => onKey(event, index)}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          hidden={active !== tab.id}
          className="ins-panel"
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
