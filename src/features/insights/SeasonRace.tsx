"use client";

// The player-of-the-season race: the leading players' running totals, match by match.
// Drag the slider (or press play) and the bars grow and overtake each other. Two measures:
// goals + assists (what happened) and xG + xA (the chances behind it).

import { useEffect, useState, type CSSProperties } from "react";
import { useLanguage, useT } from "@/i18n/language";
import { displayTeam, formatMatchDate } from "../home/format";
import { Face } from "./Face";
import { personName } from "./Person";

export type SeasonRaceData = {
  matches: { opponent: string; date: string }[];
  players: { name: string; photo: string | null; ga: number[]; xgxa: number[] }[];
};

type Measure = "ga" | "xgxa";

const STEP_MS = 420;

export function SeasonRace({ data }: { data: SeasonRaceData }) {
  const t = useT();
  const language = useLanguage();
  const lastIndex = data.matches.length - 1;
  const [index, setIndex] = useState(lastIndex);
  const [measure, setMeasure] = useState<Measure>("ga");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index >= lastIndex) setPlaying(false);
      else setIndex(index + 1);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, index, lastIndex]);

  if (data.matches.length === 0 || data.players.length === 0) return null;

  const valueOf = (player: SeasonRaceData["players"][number]) => player[measure][index] ?? 0;
  const ranked = [...data.players].sort((a, b) => valueOf(b) - valueOf(a) || a.name.localeCompare(b.name));
  const rankOf = new Map(ranked.map((p, rank) => [p.name, rank]));
  const most = Math.max(valueOf(ranked[0]!), 0.01);
  const match = data.matches[index]!;
  const places = measure === "ga" ? 0 : 2;

  const play = () => {
    if (index >= lastIndex) setIndex(0);
    setPlaying(true);
  };

  return (
    <div className="an-srace">
      <div className="an-srace-controls">
        <div className="an-toggle" role="group" aria-label={t("bc.srace.measure")}>
          {(["ga", "xgxa"] as const).map((key) => (
            <button key={key} type="button" aria-pressed={measure === key} onClick={() => setMeasure(key)}>
              {t(`bc.srace.${key}`)}
            </button>
          ))}
        </div>
        <button type="button" className="an-play" onClick={playing ? () => setPlaying(false) : play}>
          <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span> {t(playing ? "bc.srace.pause" : "bc.srace.play")}
        </button>
      </div>

      <p className="an-srace-when" aria-live="polite">
        {t("bc.srace.after", { n: index + 1, total: data.matches.length })}{" "}
        <bdi>{t("tip.vs", { team: displayTeam(match.opponent, language) })}</bdi>
        {" · "}
        <bdi>{formatMatchDate(new Date(match.date), language)}</bdi>
      </p>

      <ol className="an-srace-list" style={{ "--rows": ranked.length } as CSSProperties}>
        {data.players.map((player) => {
          const value = valueOf(player);
          return (
            <li key={player.name} style={{ "--rank": rankOf.get(player.name) ?? 0 } as CSSProperties}>
              <Face name={player.name} photo={player.photo} size={32} />
              <span className="an-srace-name">
                <bdi>{personName(player.name, language, "short")}</bdi>
              </span>
              <span className="an-srace-track" aria-hidden="true">
                <span style={{ width: `${(value / most) * 100}%` }} />
              </span>
              <span className="an-srace-value" dir="ltr">
                {value.toFixed(places)}
              </span>
            </li>
          );
        })}
      </ol>

      <input
        className="an-srace-slider"
        type="range"
        min={0}
        max={lastIndex}
        value={index}
        dir="ltr"
        aria-label={t("bc.srace.slider")}
        onChange={(event) => {
          setPlaying(false);
          setIndex(Number(event.target.value));
        }}
      />
    </div>
  );
}
