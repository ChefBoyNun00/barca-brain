"use client";

// The in-form eleven on a pitch seen from the stand behind Barça's goal. Each player is their shirt
// and their average rating; choose one to see the matches behind the number.

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/Icon";
import { useLanguage, useT } from "@/i18n/language";
import type { HomeTeam } from "@/domain/home";
import type { Jersey } from "../../squad/jersey-data";
import { ShirtBack } from "../../squad/ShirtBack";
import { displayTeam, formatMatchDate } from "../../home/format";
import type { FormXi, PlayerForm } from "../brain/form-xi";
import { Crest } from "../Face";
import { Person } from "../Person";
import { SceneCount } from "./SceneCount";

export type FormPlayer = {
  jersey: Jersey;
  isKeeper: boolean;
  /** "E. García" when two of them share a surname. */
  shortName: string;
  /** Their page in the app; null for a player not in the squad list. */
  href: string | null;
};

/* ---------- The pitch in perspective ---------- */

const WIDTH = 100;
const HEIGHT = 112;
/** How much narrower the far goal line is than the near one. */
const DEPTH = 0.38;

/** A point on the pitch (x: 0 left to 1 right, y: 0 near goal to 1 far goal) as drawn. */
function project(x: number, y: number): { left: number; top: number; scale: number } {
  const scale = 1 / (1 + DEPTH * y);
  return {
    left: WIDTH * (0.5 + (x - 0.5) * scale),
    top: HEIGHT * (1 - y * (1 + DEPTH) * scale),
    scale,
  };
}

const path = (points: [number, number][], close = false) =>
  points
    .map(([x, y], i) => {
      const { left, top } = project(x, y);
      return `${i === 0 ? "M" : "L"}${left.toFixed(2)} ${top.toFixed(2)}`;
    })
    .join("") + (close ? "Z" : "");

const box = (x0: number, x1: number, y0: number, y1: number) =>
  path(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
    true,
  );

/** The centre circle: 9.15m on a 68m by 105m pitch. */
const CIRCLE = path(
  Array.from({ length: 49 }, (_, i): [number, number] => {
    const angle = (i / 48) * Math.PI * 2;
    return [0.5 + 0.135 * Math.cos(angle), 0.5 + 0.087 * Math.sin(angle)];
  }),
);
const STRIPES = [0, 2, 4, 6, 8].map((i) => box(0, 1, i / 10, (i + 1) / 10));

function Lines() {
  return (
    <svg className="iv-pitch-lines" preserveAspectRatio="none" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <path className="iv-grass" d={box(0, 1, 0, 1)} />
      {STRIPES.map((d) => (
        <path key={d} className="iv-stripe" d={d} />
      ))}
      <path d={box(0, 1, 0, 1)} />
      <path
        d={path([
          [0, 0.5],
          [1, 0.5],
        ])}
      />
      <path d={CIRCLE} />
      <path d={box(0.2, 0.8, 0, 0.157)} />
      <path d={box(0.36, 0.64, 0, 0.052)} />
      <path d={box(0.2, 0.8, 0.843, 1)} />
      <path d={box(0.36, 0.64, 0.948, 1)} />
    </svg>
  );
}

/* ---------- The eleven ---------- */

export type PitchMatch = { id: string; kickoffAt: Date; opponent: HomeTeam };

export function FormPitch({ xi, players, matches }: { xi: FormXi; players: Record<string, FormPlayer>; matches: PitchMatch[] }) {
  const t = useT();
  const everyone = [...xi.eleven.map((place) => place.player), ...(xi.next ? [xi.next] : [])];
  const best = everyone.slice(0, xi.eleven.length).sort((a, b) => b.average - a.average)[0];
  const [chosen, setChosen] = useState(best?.name ?? "");
  const shown = everyone.find((player) => player.name === chosen) ?? best;
  if (!shown) return null;
  return (
    <div className="iv-form">
      {/* The pitch keeps its real left and right in every language. */}
      <div className="iv-pitch-box">
        <div className="iv-pitch-fit">
          <div className="iv-pitch" dir="ltr">
            <Lines />
            <ul>
              {xi.eleven.map(({ slot, player }, i) => {
                const spot = project(1 - slot.x, slot.y);
                return (
                  <li
                    key={slot.id}
                    style={
                      {
                        left: `${spot.left}%`,
                        top: `${(spot.top / HEIGHT) * 100}%`,
                        "--scale": 0.72 + 0.28 * spot.scale,
                        "--i": i,
                      } as CSSProperties
                    }
                  >
                    <button
                      type="button"
                      className="iv-player"
                      aria-pressed={player.name === shown.name}
                      onClick={() => setChosen(player.name)}
                    >
                      <Shirt player={players[player.name]} />
                      <span className="iv-player-name">
                        <Person name={player.name} short englishShort={players[player.name]?.shortName} />
                      </span>
                      <Rating value={player.average} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
      <div className="iv-form-side">
        <PlayerCard form={shown} player={players[shown.name]} matches={matches} />
        {xi.next && (
          <button
            type="button"
            className="iv-form-next iv-tall"
            aria-pressed={xi.next.name === shown.name}
            onClick={() => setChosen(xi.next?.name ?? "")}
          >
            <span>{t("insights.xi.next")}</span>
            <b>
              <Person name={xi.next.name} />
            </b>
            <Rating value={xi.next.average} />
          </button>
        )}
      </div>
    </div>
  );
}

function Shirt({ player }: { player: FormPlayer | undefined }) {
  return player ? <ShirtBack jersey={player.jersey} keeper={player.isKeeper} className="iv-shirt" /> : null;
}

function Rating({ value }: { value: number }) {
  return (
    <b className="iv-rating" dir="ltr">
      {value.toFixed(1)}
    </b>
  );
}

/** One player's window: the average, then each match's rating out of ten. */
function PlayerCard({ form, player, matches }: { form: PlayerForm; player: FormPlayer | undefined; matches: PitchMatch[] }) {
  const t = useT();
  const language = useLanguage();
  const byMatch = new Map(form.matches.map((line) => [line.matchId, line]));
  return (
    <div className="iv-who" aria-live="polite">
      <div className="iv-who-top">
        <Shirt player={player} />
        <div>
          <h3>
            <Person name={form.name} />
          </h3>
          {form.goals > 0 && (
            <p>{form.goals === 1 ? t("brain.scorers.goalsOne") : t("brain.scorers.goals", { goals: form.goals })}</p>
          )}
        </div>
        <p className="iv-who-average">
          <b dir="ltr" key={form.name}>
            <SceneCount text={form.average.toFixed(1)} />
          </b>
          <span>{t("insights.xi.average")}</span>
        </p>
      </div>
      <ol className="iv-who-matches">
        {matches.map((match) => {
          const line = byMatch.get(match.id);
          return (
            <li key={match.id} data-none={line ? undefined : ""}>
              <b dir="ltr">{line ? line.rating.toFixed(1) : "–"}</b>
              <i aria-hidden="true">
                <i style={{ "--to": line ? line.rating / 10 : 0 } as CSSProperties} />
              </i>
              <Crest url={match.opponent.logoUrl} size={24} />
              <span className="sr-only">
                {displayTeam(match.opponent.name, language)}, {formatMatchDate(match.kickoffAt, language)}
              </span>
            </li>
          );
        })}
      </ol>
      {player?.href && (
        <Link href={player.href} className="iv-who-page" aria-label={t("insights.xi.page")}>
          <Icon name="chevron" />
          <span>{t("insights.xi.page")}</span>
        </Link>
      )}
    </div>
  );
}
