// The broadcast ticker: true facts from the page, running across the top without end. It stops
// under the pointer or keyboard focus, and is a still, scrollable row with reduced motion.

import type { CSSProperties, ReactNode } from "react";
import { Crest } from "../Face";

export type TickerItem = { key: string; crest: string | null; text: ReactNode };

/** Seconds each item takes to cross, so long and short tickers move at the same calm speed. */
const SECONDS_PER_ITEM = 7;

function Run({ items, hidden = false }: { items: TickerItem[]; hidden?: boolean }) {
  return (
    <ul className="br-ticker-run" aria-hidden={hidden ? "true" : undefined}>
      {items.map((item) => (
        <li key={item.key}>
          <Crest url={item.crest} size={22} fit />
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Ticker({ items }: { items: TickerItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="br-ticker" style={{ "--seconds": `${items.length * SECONDS_PER_ITEM}s` } as CSSProperties}>
      <div className="br-ticker-belt">
        <Run items={items} />
        {/* The second copy closes the loop; screen readers get the facts once. */}
        <Run items={items} hidden />
      </div>
    </div>
  );
}
