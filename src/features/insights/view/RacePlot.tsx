"use client";

// Points match by match, one line each, with a marker you move by tapping or with a mouse. Used
// for the title race and for this season against the great ones.

import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { useLanguage } from "@/i18n/language";

export type PlotLine = {
  id: string;
  points: readonly number[];
  /** This season's Barça: the gold line, on top. */
  isBarca: boolean;
  /** What travels along the line: a crest, or a season. */
  marker: ReactNode;
};

/** A line's points after `match` matches, or after its last one. */
export const pointsAfter = (line: { points: readonly number[] }, match: number) =>
  match === 0 ? 0 : (line.points[Math.min(match, line.points.length) - 1] ?? 0);

export function RacePlot({
  lines,
  matches,
  reach = matches,
  at,
  onMove,
  label,
  valueText,
}: {
  lines: PlotLine[];
  /** How many matches the plot is wide. */
  matches: number;
  /** The last match the marker can go to, when the plot is wider than what has been played. */
  reach?: number;
  at: number;
  onMove: (match: number) => void;
  label: string;
  valueText: string;
}) {
  const rtl = useLanguage() === "he";
  const top = Math.max(1, ...lines.map((line) => line.points.at(-1) ?? 0));
  const x = (match: number) => (match / matches) * 100;
  const y = (points: number) => 100 - (points / top) * 100;
  /** The match under the pointer, counted in the direction the page is read. */
  const read = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const across = (event.clientX - box.left) / box.width;
    onMove(Math.min(reach, Math.max(1, Math.round((rtl ? 1 - across : across) * matches))));
  };
  return (
    <div>
      {/* A tap or a mouse reads the lines. A finger going sideways is left alone: it swipes to the next scene. */}
      <div
        className="iv-race-plot"
        onClick={read}
        onPointerMove={(event) => event.pointerType === "mouse" && read(event)}
        onPointerLeave={(event) => event.pointerType === "mouse" && onMove(reach)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((line) => (
            <line key={line} x1={0} x2={100} y1={line} y2={line} />
          ))}
          {/* Barça last, so their line lies on top. */}
          {[...lines]
            .sort((a, b) => Number(a.isBarca) - Number(b.isBarca))
            .map((line) => (
              <polyline
                key={line.id}
                data-barca={line.isBarca ? "" : undefined}
                points={["0,100", ...line.points.map((points, i) => `${x(i + 1)},${y(points)}`)].join(" ")}
              />
            ))}
        </svg>
        <span className="iv-race-now" style={{ "--x": `${x(at)}%` } as CSSProperties} aria-hidden="true" />
        {lines.map((line) => (
          <span
            key={line.id}
            className="iv-race-mark"
            data-barca={line.isBarca ? "" : undefined}
            style={{ "--x": `${x(Math.min(at, line.points.length))}%`, "--y": `${y(pointsAfter(line, at))}%` } as CSSProperties}
            aria-hidden="true"
          >
            {line.marker}
          </span>
        ))}
        <input
          type="range"
          min={1}
          max={reach}
          value={at}
          aria-label={label}
          aria-valuetext={valueText}
          onChange={(event) => onMove(Number(event.target.value))}
        />
      </div>
      {/* The two ends, so the line reads the same way in both directions of writing. */}
      <p className="iv-race-ends" aria-hidden="true">
        <span>0</span>
        <span>{matches}</span>
      </p>
    </div>
  );
}
