"use client";

// This season against the great ones: Barça's points after the same number of matches, then and now.
// Choosing a season brings its photo up behind everything.

import { useState } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { LEGEND_FIRST, LEGEND_SEASONS } from "@/config/legends";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { Crest } from "../Face";
import { Competition } from "../Localized";
import { pointsAfter, RacePlot } from "./RacePlot";
import { SceneCount } from "./SceneCount";
import { useScene } from "./stage-context";

export function LegendRace({ season, points }: { season: string; points: number[] }) {
  const t = useT();
  const { on, photo, pickPhoto } = useScene();
  const played = points.length;
  const [at, setAt] = useState(played);
  // Back to today once the reader has moved on to another scene.
  if (!on && at !== played) setAt(played);
  const legend = LEGEND_SEASONS[photo] ?? LEGEND_SEASONS[LEGEND_FIRST];
  if (!legend) return null;
  const ours = pointsAfter({ points }, at);
  const theirs = pointsAfter(legend, at);
  const gap = Math.abs(ours - theirs);
  const say =
    `insights.legends.${gap === 0 ? "level" : `${ours > theirs ? "ahead" : "behind"}${gap === 1 ? "One" : ""}`}` as TextKey;
  const now = t("stage.title.now", { played: at });
  return (
    <div className="iv-legends">
      <div className="iv-legend-seasons" role="group" aria-label={t("insights.legends.choose")}>
        {LEGEND_SEASONS.map((entry, i) => (
          <button key={entry.season} type="button" aria-pressed={i === photo} onClick={() => pickPhoto(i)} dir="ltr">
            {entry.season}
          </button>
        ))}
      </div>
      <div className="iv-versus">
        <p data-who="now">
          <b dir="ltr">
            <SceneCount text={String(ours)} durationMs={700} />
          </b>
          <span dir="ltr">{season}</span>
        </p>
        <p data-who="then">
          <b dir="ltr">
            <SceneCount text={String(theirs)} durationMs={700} />
          </b>
          <span dir="ltr">{legend.season}</span>
        </p>
        <p className="iv-versus-say" aria-live="polite">
          {t(say, { gap, season: `\u2066${legend.season}\u2069` })}
        </p>
      </div>
      <div className="iv-versus-plot">
        <p className="iv-race-at">{now}</p>
        <RacePlot
          key={legend.season}
          lines={[
            { id: "then", points: legend.points, isBarca: false, marker: <i className="iv-dot" /> },
            { id: "now", points, isBarca: true, marker: <Crest url={BARCA_CREST_URL} size={30} /> },
          ]}
          matches={legend.points.length}
          reach={played}
          at={at}
          onMove={setAt}
          label={t("insights.legends.title")}
          valueText={now}
        />
        <p className="iv-versus-end">
          {t("insights.legends.end", { points: legend.points.at(-1) ?? 0, goals: legend.goals })}
          <span className="iv-won">
            {legend.won.map((name) => (
              <span key={name}>
                <Competition name={name} />
              </span>
            ))}
          </span>
        </p>
      </div>
    </div>
  );
}
