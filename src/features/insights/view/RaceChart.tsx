"use client";

import { useState } from "react";
import { useT } from "@/i18n/language";
import type { RaceLine } from "../brain/dossier";
import { Crest } from "../Face";
import { Team } from "../Localized";
import { pointsAfter, RacePlot } from "./RacePlot";
import { useScene } from "./stage-context";

/** The title race as it was run. Move along it and the teams underneath show their points at that moment. */
export function RaceChart({ lines }: { lines: RaceLine[] }) {
  const t = useT();
  const matches = Math.max(1, ...lines.map((line) => line.points.length));
  const { on } = useScene();
  const [at, setAt] = useState(matches);
  // Back to today once the reader has moved on to another scene.
  if (!on && at !== matches) setAt(matches);
  const now = t("stage.title.now", { played: at });
  return (
    <div className="iv-race">
      <RacePlot
        lines={lines.map((line) => ({
          id: line.teamId,
          points: line.points,
          isBarca: line.isBarca,
          marker: <Crest url={line.logoUrl} size={line.isBarca ? 30 : 24} />,
        }))}
        matches={matches}
        at={at}
        onMove={setAt}
        label={t("dossier.race.note")}
        valueText={now}
      />
      <p className="iv-race-at">{now}</p>
      <ol className="iv-race-key">
        {[...lines]
          .sort((a, b) => pointsAfter(b, at) - pointsAfter(a, at))
          .map((line) => (
            <li key={line.teamId} data-barca={line.isBarca ? "" : undefined}>
              <Crest url={line.logoUrl} size={24} />
              <b dir="ltr">{pointsAfter(line, at)}</b>
              <span>
                <Team name={line.name} />
                {/* A game in hand: their points are from fewer matches than the line above says. */}
                {line.points.length < at && <small> {t("stage.num.played", { played: line.points.length })}</small>}
              </span>
            </li>
          ))}
      </ol>
    </div>
  );
}
