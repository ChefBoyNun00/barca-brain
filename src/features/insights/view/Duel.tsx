import type { CSSProperties, ReactNode } from "react";
import { T } from "@/i18n/language";

/**
 * One measure, Barça against the other side: two bars growing out from the middle, so the longer
 * one is seen before any number is read. The better side's number is bright, the other's is quiet.
 */
export function Duel({
  label,
  ours,
  theirs,
  format,
  lowerIsBetter = false,
  tall = false,
}: {
  label: ReactNode;
  /** Null when the source did not give it, which is not zero. */
  ours: number | null;
  theirs: number | null;
  format: (value: number) => string;
  lowerIsBetter?: boolean;
  /** Left out where the screen is too short for every measure. */
  tall?: boolean;
}) {
  if (ours === null || theirs === null) return null;
  const most = Math.max(ours, theirs) || 1;
  // Compared as they are shown: two sides that both read 1.0 are level.
  const level = format(ours) === format(theirs);
  const oursAhead = !level && ours < theirs === lowerIsBetter;
  const side = (who: "barca" | "opponent", value: number, ahead: boolean) => (
    <span className="iv-duel-side" data-who={who} data-ahead={ahead || undefined}>
      <span className="sr-only">
        <T k={who === "barca" ? "brain.side.barca" : "stage.tape.them"} />{" "}
      </span>
      <b dir="ltr">{format(value)}</b>
      <i aria-hidden="true">
        <i style={{ "--to": value / most } as CSSProperties} />
      </i>
    </span>
  );
  return (
    <li className={tall ? "iv-duel iv-tall" : "iv-duel"}>
      <span className="iv-duel-label">{label}</span>
      {side("barca", ours, oursAhead)}
      {side("opponent", theirs, !level && !oursAhead)}
    </li>
  );
}
