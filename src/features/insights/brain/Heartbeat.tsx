"use client";

// The heart monitor across the stage: the line draws itself, then a gold dot beats at "now".
// Each beat can be touched, hovered or tabbed to, and says which match it was.

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useLanguage, useT } from "@/i18n/language";
import { formatScore } from "@/i18n/numbers";
import { displayTeam, formatMatchDate } from "../../home/format";
import { describeOutcome } from "../../home/season-story";
import { Crest } from "../Face";
import { heartbeatPath, MONITOR, type Season } from "./season-pulse";
import { CountUp } from "./Motion";

export function Heartbeat({ season }: { season: Season }) {
  const t = useT();
  const language = useLanguage();
  const [active, setActive] = useState<number | null>(null);
  const { beats } = season;
  const { d, peaks } = heartbeatPath(beats);
  const lastIndex = beats.length - 1;
  const shown = beats[active ?? lastIndex];
  const shownAt = peaks[active ?? lastIndex];
  const list = useRef<HTMLOListElement>(null);

  // One Tab stop for the whole line; the arrows walk it, mirrored in Hebrew like the line itself.
  const onKeyDown = (event: KeyboardEvent) => {
    const forward = language === "he" ? "ArrowLeft" : "ArrowRight";
    const back = language === "he" ? "ArrowRight" : "ArrowLeft";
    const current = active ?? lastIndex;
    const next =
      event.key === forward ? current + 1 : event.key === back ? current - 1 : event.key === "Home" ? 0 : event.key === "End" ? lastIndex : null;
    if (next === null) return;
    event.preventDefault();
    const index = Math.min(lastIndex, Math.max(0, next));
    list.current?.querySelectorAll<HTMLButtonElement>("button")[index]?.focus();
  };

  return (
    <section className="br-pulse" aria-labelledby="br-pulse-title">
      <header className="br-pulse-head">
        <h2 id="br-pulse-title" className="br-pulse-title">
          {t("brain.pulse.title")}
        </h2>
        <dl className="br-pulse-totals">
          {(
            [
              ["won", season.won],
              ["drawn", season.drawn],
              ["lost", season.lost],
              ["goals", season.goals],
            ] as const
          ).map(([key, value]) => (
            <div key={key} data-total={key}>
              <dt>{t(`brain.pulse.${key}`)}</dt>
              <dd>
                <CountUp text={String(value)} />
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="br-pulse-monitor" onPointerLeave={() => setActive(null)}>
        <svg
          className="br-pulse-line"
          viewBox={`0 0 ${MONITOR.width} ${MONITOR.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path className="br-pulse-glow" d={d} pathLength={1} />
          <path className="br-pulse-trace" d={d} pathLength={1} />
        </svg>

        {/* "Now": the dot at the end of the line, beating. */}
        <span
          className="br-pulse-now"
          aria-hidden="true"
          style={{ "--y": MONITOR.baseline / MONITOR.height } as CSSProperties}
        />

        {shown && shownAt && (
          <p
            className="br-pulse-card"
            data-outcome={shown.outcome}
            style={{ "--x": shownAt.x / MONITOR.width } as CSSProperties}
            aria-hidden="true"
          >
            <Crest url={shown.logoUrl} size={28} fit />
            <span className="br-pulse-card-score">{formatScore(language, shown.goalsFor, shown.goalsAgainst)}</span>
            <span className="br-pulse-card-team">
              <bdi>{displayTeam(shown.opponent, language)}</bdi>
              <small>{formatMatchDate(new Date(shown.kickoffAt), language)}</small>
            </span>
          </p>
        )}

        <ol ref={list} className="br-pulse-beats" onKeyDown={onKeyDown}>
          {beats.map((beat, index) => {
            const at = peaks[index];
            if (!at) return null;
            return (
              <li key={beat.id}>
                <button
                  type="button"
                  tabIndex={(active ?? lastIndex) === index ? 0 : -1}
                  className="br-pulse-beat"
                  data-outcome={beat.outcome}
                  data-active={(active ?? lastIndex) === index ? "" : undefined}
                  style={{ "--x": at.x / MONITOR.width, "--y": at.y / MONITOR.height } as CSSProperties}
                  aria-label={`${describeOutcome(beat.outcome, language)} ${formatScore(language, beat.goalsFor, beat.goalsAgainst)} ${displayTeam(beat.opponent, language)}`}
                  onPointerEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onClick={() => setActive(index)}
                />
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
