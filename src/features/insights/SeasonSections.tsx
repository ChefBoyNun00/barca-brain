// Winning the ball back, and home / away / La Liga / Europe. Every number comes from
// analysis.ts; this file only draws.

import type { CSSProperties } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import type { Pressing, Split, SplitKey } from "./analysis";
import { Crest, Face } from "./Face";
import { TextWithTeam } from "./Localized";
import { Big, fixed } from "./parts";
import { Person } from "./Person";
import { tipProps } from "./tip";

/* ---------- Winning the ball back ---------- */

export function PressBigs({ pressing, ppda }: { pressing: Pressing; ppda: number | null }) {
  return (
    <div className="bc-bigs bc-bigs-wide">
      <Big value={fixed(ppda, 1)} label={<T k="bc.press.ppda" />} hint={<T k="bc.press.ppdaHint" />} accent />
      <Big value={fixed(pressing.recoveries, 0)} label={<T k="bc.press.recoveries" />} />
      <Big value={fixed(pressing.tackles, 1)} label={<T k="bc.press.tackles" />} />
      <Big value={fixed(pressing.interceptions, 1)} label={<T k="bc.press.interceptions" />} />
      {pressing.duelShare !== null && <Big value={`${pressing.duelShare}%`} label={<T k="bc.press.duels" />} />}
      {pressing.aerialShare !== null && <Big value={`${pressing.aerialShare}%`} label={<T k="bc.press.aerials" />} />}
    </div>
  );
}

/** PPDA per match, oldest on the left. Taller bar = harder press (fewer passes allowed). */
export function PpdaChart({ pressing, crestOf }: { pressing: Pressing; crestOf: (name: string) => string | null }) {
  const hardest = Math.min(...pressing.matches.map((m) => m.ppda));
  return (
    <div className="an-xpts an-ppda" data-anim dir="ltr" role="img" aria-labelledby="an-ppda-title">
      {pressing.matches.map((m, i) => (
        <div
          key={m.id}
          className="an-xpts-col"
          style={{ "--i": i } as CSSProperties}
          {...tipProps({
            team: m.opponent,
            date: m.kickoffAt.toISOString(),
            score: [m.goalsFor, m.goalsAgainst],
            rows: [
              ["tip.ppda", m.ppda.toFixed(1)],
              ...(m.recoveries !== null ? ([["tip.recoveries", String(m.recoveries)]] as [TextKey, string][]) : []),
            ],
          })}
        >
          <span className="an-xpts-track">
            {/* Pressing intensity: the hardest press is full height, a press half as hard is half height. */}
            <span className="an-xpts-bar" style={{ "--h": `${(hardest / m.ppda) * 100}%` } as CSSProperties} />
          </span>
          <span className="an-xpts-crest">
            <Crest url={crestOf(m.opponent)} size={18} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function PressCallout({ pressing }: { pressing: Pressing }) {
  if (pressing.matches.length < 2) return null;
  const sorted = [...pressing.matches].sort((a, b) => a.ppda - b.ppda);
  const hardest = sorted[0]!;
  const softest = sorted.at(-1)!;
  return (
    <ul className="an-facts">
      <li>
        <TextWithTeam k="bc.press.hardest" opponent={hardest.opponent} vars={{ ppda: hardest.ppda.toFixed(1) }} />
      </li>
      <li>
        <TextWithTeam k="bc.press.softest" opponent={softest.opponent} vars={{ ppda: softest.ppda.toFixed(1) }} />
      </li>
    </ul>
  );
}

export function BallWinners({ pressing, photos }: { pressing: Pressing; photos: Map<string, string> }) {
  const total = (w: Pressing["winners"][number]) => w.tackles + w.interceptions + w.recoveries;
  const most = Math.max(...pressing.winners.map(total), 0.01);
  return (
    <ol className="an-drivers" data-anim>
      {pressing.winners.map((w) => (
        <li
          key={w.name}
          {...tipProps({
            person: w.name,
            rows: [
              ["tip.minutes", String(w.minutes)],
              ["tip.tackles90", w.tackles.toFixed(2)],
              ["tip.interceptions90", w.interceptions.toFixed(2)],
              ["tip.recoveries90", w.recoveries.toFixed(2)],
              ...(w.duelShare !== null ? ([["tip.duels", `${w.duelShare}%`]] as [TextKey, string][]) : []),
            ],
          })}
        >
          <Face name={w.name} photo={photos.get(w.name) ?? null} size={44} />
          <div className="an-drivers-main">
            <p className="an-drivers-name">
              <Person name={w.name} />
            </p>
            <span className="an-drivers-bar" aria-hidden="true">
              <span data-part="xg" style={{ width: `${(w.tackles / most) * 100}%` }} />
              <span data-part="xa" style={{ width: `${(w.interceptions / most) * 100}%` }} />
              <span data-part="rec" style={{ width: `${(w.recoveries / most) * 100}%` }} />
            </span>
            {w.duelShare !== null && (
              <p className="an-drivers-line">
                <T k="bc.press.duelLine" vars={{ share: w.duelShare }} />
              </p>
            )}
          </div>
          <span className="an-drivers-total" dir="ltr">
            {total(w).toFixed(1)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function BallWinnersKey() {
  return (
    <p className="bc-legend">
      <span className="an-key" data-side="xg">
        <T k="bc.press.key.tackles" />
      </span>
      <span className="an-key" data-side="xa">
        <T k="bc.press.key.interceptions" />
      </span>
      <span className="an-key" data-side="rec">
        <T k="bc.press.key.recoveries" />
      </span>
    </p>
  );
}

/* ---------- Home, away, La Liga, Europe ---------- */

type SplitRow = { key: TextKey; pick: (s: Split) => number | null; places: number; suffix?: string; lowerIsBetter?: boolean };

const SPLIT_ROWS: SplitRow[] = [
  { key: "bc.split.points", pick: (s) => s.points, places: 2 },
  { key: "bc.split.xpts", pick: (s) => s.xPts, places: 2 },
  { key: "bc.split.goalsFor", pick: (s) => s.goalsFor, places: 1 },
  { key: "bc.split.goalsAgainst", pick: (s) => s.goalsAgainst, places: 1, lowerIsBetter: true },
  { key: "bc.split.xgFor", pick: (s) => s.xgFor, places: 2 },
  { key: "bc.split.xgAgainst", pick: (s) => s.xgAgainst, places: 2, lowerIsBetter: true },
  { key: "bc.split.possession", pick: (s) => s.possession, places: 0, suffix: "%" },
];

/** Two columns side by side; the better value of each pair is marked. */
export function SplitTable({ splits, pair, labelledBy }: { splits: Split[]; pair: [SplitKey, SplitKey]; labelledBy: string }) {
  const a = splits.find((s) => s.key === pair[0]);
  const b = splits.find((s) => s.key === pair[1]);
  if (!a || !b) return null;
  return (
    <table className="an-states-table an-split" aria-labelledby={labelledBy}>
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">
              <T k="bc.split.measure" />
            </span>
          </th>
          {[a, b].map((s) => (
            <th scope="col" key={s.key}>
              <T k={`bc.split.${s.key}`} />
              <span className="an-sub">
                <T k="bc.split.matches" vars={{ count: s.matches }} />
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {SPLIT_ROWS.map((row) => {
          const va = row.pick(a);
          const vb = row.pick(b);
          if (va === null || vb === null) return null;
          const ra = Number(va.toFixed(row.places));
          const rb = Number(vb.toFixed(row.places));
          const better = ra === rb ? null : ra > rb !== Boolean(row.lowerIsBetter) ? "a" : "b";
          return (
            <tr key={row.key}>
              <th scope="row">
                <T k={row.key} />
              </th>
              <td data-better={better === "a" ? "" : undefined}>
                <bdi dir="ltr">
                  {va.toFixed(row.places)}
                  {row.suffix ?? ""}
                </bdi>
              </td>
              <td data-better={better === "b" ? "" : undefined}>
                <bdi dir="ltr">
                  {vb.toFixed(row.places)}
                  {row.suffix ?? ""}
                </bdi>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** One sentence per pair, about the gap that matters most: chances allowed, then points. */
export function SplitCallout({ splits, pair }: { splits: Split[]; pair: [SplitKey, SplitKey] }) {
  const a = splits.find((s) => s.key === pair[0]);
  const b = splits.find((s) => s.key === pair[1]);
  if (!a || !b || a.xgAgainst === null || b.xgAgainst === null) return null;
  const tag = pair[0] === "home" ? "place" : "comp";
  const gap = Math.abs(a.xgAgainst - b.xgAgainst);
  return (
    <p className="bc-callout">
      <T
        k={gap < 0.15 ? `bc.split.${tag}.same` : a.xgAgainst < b.xgAgainst ? `bc.split.${tag}.firstTighter` : `bc.split.${tag}.secondTighter`}
        vars={{ a: a.xgAgainst.toFixed(2), b: b.xgAgainst.toFixed(2) }}
      />{" "}
      <T k={`bc.split.${tag}.points`} vars={{ a: a.points.toFixed(2), b: b.points.toFixed(2) }} />
    </p>
  );
}
