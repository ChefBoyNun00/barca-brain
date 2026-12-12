import type { CSSProperties } from "react";
import { standOf, type Story } from "./stories";

/**
 * How loud a story is, as the Camp Nou would show it: every outlet running it holds up one card,
 * coloured by which press it is, and the cards turn over one after another. The count is always
 * written next to it, so this is decoration for anyone who cannot see it.
 */
export function Stand({ story, size = "small" }: { story: Story; size?: "small" | "large" }) {
  const cards = standOf(story);
  return (
    <span className="nf-stand" data-size={size} aria-hidden="true">
      {cards.map((side, index) => (
        <span key={index} data-side={side ?? "unknown"} style={{ "--i": index } as CSSProperties} />
      ))}
    </span>
  );
}
