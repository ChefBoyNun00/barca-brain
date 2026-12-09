// Building blocks shared by the Insights page's segments: the segment frame, cards, big figures,
// the side-by-side tape and the shot map. Moved out of BroadcastPage.tsx unchanged.

import type { CSSProperties, ReactNode } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import type { PitchPoint, Shot } from "@/domain/match-stats";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { Crest } from "./Face";
import { Team } from "./Localized";
import { Pitch } from "./pitch";
import { SITUATION_GROUP } from "./tactics";
import { tipProps, xgText } from "./tip";

export const fixed = (value: number | null, places: number) => (value === null ? "–" : value.toFixed(places));

export function Segment({
  id,
  index,
  title,
  lede,
  children,
}: {
  id: string;
  index: string;
  title: ReactNode;
  lede?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="bc-seg" aria-labelledby={`${id}-title`}>
      <header className="page-gutter bc-seg-head">
        <span className="bc-seg-index" aria-hidden="true">
          {index}
        </span>
        <div>
          <h2 id={`${id}-title`} className="bc-seg-title">
            {title}
          </h2>
          {lede && <p className="bc-seg-lede">{lede}</p>}
        </div>
      </header>
      <div className="page-gutter bc-seg-body">{children}</div>
    </section>
  );
}

export function Card({
  title,
  note,
  children,
  className,
  tone,
}: {
  title?: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
  tone?: "gold" | "garnet" | "blue";
}) {
  return (
    <article className={`bc-card ${className ?? ""}`} data-tone={tone}>
      {title && <h3 className="bc-card-title">{title}</h3>}
      {note && <p className="bc-card-note">{note}</p>}
      {children}
    </article>
  );
}

/** A broadcast figure: a huge number, its label under it, an optional line of context. */
export function Big({ value, label, hint, accent }: { value: string; label: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="bc-big" data-accent={accent ? "" : undefined}>
      <span className="bc-big-num" dir="ltr">
        {value}
      </span>
      <span className="bc-big-label">{label}</span>
      {hint && <span className="bc-big-hint">{hint}</span>}
    </div>
  );
}

export type TapeRow = { key: TextKey; us: number | null; them: number | null; places: number; suffix?: string; lowerIsBetter?: boolean };

export function Tape({ rows, opponent, opponentCrest }: { rows: TapeRow[]; opponent: string; opponentCrest: string | null }) {
  return (
    <div className="bc-tape">
      <div className="bc-tape-head">
        <span className="bc-tape-side">
          <Crest url={BARCA_CREST_URL} size={28} />
          <Team name="Barça" />
        </span>
        <span className="bc-tape-side" data-side="them">
          <Team name={opponent} />
          <Crest url={opponentCrest} size={28} />
        </span>
      </div>
      {rows
        .filter((row) => row.us !== null && row.them !== null)
        .map((row) => {
          const us = row.us as number;
          const them = row.them as number;
          const usText = `${us.toFixed(row.places)}${row.suffix ?? ""}`;
          const themText = `${them.toFixed(row.places)}${row.suffix ?? ""}`;
          const usRounded = Number(us.toFixed(row.places));
          const themRounded = Number(them.toFixed(row.places));
          const better = usRounded === themRounded ? null : usRounded > themRounded !== Boolean(row.lowerIsBetter) ? "us" : "them";
          const total = us + them;
          const share = total > 0 ? (us / total) * 100 : 50;
          return (
            <div key={row.key} className="bc-tape-row">
              <span className="bc-tape-value" data-better={better === "us" ? "" : undefined} dir="ltr">
                {usText}
              </span>
              <div className="bc-tape-mid">
                <span className="bc-tape-label">
                  <T k={row.key} />
                </span>
                <span className="bc-tape-bar" aria-hidden="true" style={{ "--share": `${share}%` } as CSSProperties}>
                  <span data-side="us" />
                  <span data-side="them" />
                </span>
              </div>
              <span className="bc-tape-value" data-side="them" data-better={better === "them" ? "" : undefined} dir="ltr">
                {themText}
              </span>
            </div>
          );
        })}
    </div>
  );
}

/** Shots on the half they attack, seen from the shooter. Bigger = better chance; filled = goal. */
export function ShotDots({ shots, side, labelledBy }: { shots: Shot[]; side: "for" | "against"; labelledBy: string }) {
  const sorted = [...shots].sort((a, b) => b.xg - a.xg);
  const X = (at: PitchPoint) => at.across * 68;
  const Y = (at: PitchPoint) => (1 - at.along) * 105;
  return (
    <Pitch half labelledBy={labelledBy} className="bc-pitch bc-pitch-shots">
      <g data-side={side}>
        {sorted.map((shot, index) => (
          <circle
            key={index}
            cx={X(shot.at)}
            cy={Y(shot.at)}
            r={0.45 + Math.sqrt(shot.xg) * 2.3}
            className="shot"
            data-result={shot.result}
            {...tipProps(
              {
                person: shot.player,
                rows: [
                  ["tip.minute", `${shot.minute}′`],
                  ["tip.xg", xgText(shot.xg)],
                  ["tip.situation", { k: `tac.situation.${SITUATION_GROUP[shot.situation]}` }],
                  ["tip.result", { k: `tip.result.${shot.result}` }],
                ],
              },
              false,
            )}
          />
        ))}
      </g>
    </Pitch>
  );
}

export function ShotKey() {
  return (
    <p className="bc-legend">
      <span className="bc-key" data-key="goal">
        <T k="tac.shots.goal" />
      </span>
      <span className="bc-key" data-key="miss">
        <T k="tac.shots.noGoal" />
      </span>
      <span className="bc-key-size">
        <T k="tac.shots.size" />
      </span>
    </p>
  );
}

