// The next match by the numbers: the chances and likely scores the season's goals point to, then
// the two teams side by side. Server components; words and scores switch language on the client.

import type { CSSProperties } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { BRAIN_FORM_MATCHES } from "@/config/insights";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { Crest } from "../Face";
import { Score } from "../Localized";
import type { SideView } from "./build";
import { percentOf, percentShares, type MatchForecast } from "./forecast";
import { CountUp } from "./Motion";
import { pointsPerMatch, type TeamProfile } from "./profile";
import { WithTeam } from "./Words";
import type { MetricFormat } from "./ranks";

const fill = (to: number) => ({ "--to": to }) as CSSProperties;

export function Odds({ forecast, opponent, crest }: { forecast: MatchForecast; opponent: string; crest: string | null }) {
  const outcomes = [
    { who: "win", chance: forecast.win, label: <T k="stage.odds.win" /> },
    { who: "draw", chance: forecast.draw, label: <T k="stage.odds.draw" /> },
    { who: "loss", chance: forecast.loss, label: <WithTeam k="stage.odds.loss" opponent={opponent} /> },
  ];
  const shares = percentShares(outcomes.map((outcome) => outcome.chance));
  const rings: { k: TextKey; chance: number }[] = [
    { k: "stage.odds.both", chance: forecast.bothScore },
    { k: "stage.odds.three", chance: forecast.threeOrMore },
    { k: "stage.odds.clean", chance: forecast.cleanSheet },
  ];
  return (
    <section className="sx-odds sx-glass">
      <h3 className="sx-h">
        <T k="stage.odds.title" />
      </h3>
      <ul className="sx-outcomes">
        {outcomes.map((outcome, i) => (
          <li key={outcome.who} data-who={outcome.who}>
            <b dir="ltr">
              <CountUp text={shares[i] ?? ""} />
            </b>
            <span>{outcome.label}</span>
          </li>
        ))}
      </ul>
      <div className="sx-split-bar" aria-hidden="true">
        {outcomes.map((outcome) => (
          <i key={outcome.who} data-who={outcome.who} style={{ flexGrow: outcome.chance }} />
        ))}
      </div>

      <div className="sx-odds-grid">
        <div className="sx-expected">
          <h4>
            <T k="stage.odds.goals" />
          </h4>
          <p>
            <span>
              <Crest url={BARCA_CREST_URL} size={32} fit />
              <b dir="ltr">{forecast.expectedFor.toFixed(1)}</b>
              <span className="sr-only">
                <T k="brain.side.barca" />
              </span>
            </span>
            <span>
              <b dir="ltr">{forecast.expectedAgainst.toFixed(1)}</b>
              <Crest url={crest} size={32} fit />
            </span>
          </p>
        </div>
        <div className="sx-scores">
          <h4>
            <T k="stage.odds.scores" />
          </h4>
          <ol>
            {forecast.scores.map((score) => (
              <li key={`${score.goalsFor}-${score.goalsAgainst}`}>
                <b>
                  <Score goalsFor={score.goalsFor} goalsAgainst={score.goalsAgainst} />
                </b>
                <small dir="ltr">{percentOf(score.chance)}</small>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <ul className="sx-rings">
        {rings.map((ring) => (
          <li key={ring.k}>
            <span className="sx-ring" style={fill(ring.chance)}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="43" />
                <circle cx="50" cy="50" r="43" pathLength={1} />
              </svg>
              <b dir="ltr">{percentOf(ring.chance)}</b>
            </span>
            <span>
              <T k={ring.k} />
            </span>
          </li>
        ))}
      </ul>
      <p className="sx-fine">
        <T k="stage.odds.note" />
      </p>
    </section>
  );
}

type TapeRow = { k: TextKey; ours: number | null; theirs: number | null; format: MetricFormat; lowerIsBetter?: boolean };

const perMatch = (total: number, matches: number) => (matches === 0 ? null : total / matches);

function tapeRows(barca: TeamProfile, opponent: TeamProfile, barcaAtHome: boolean): TapeRow[] {
  const row = (k: TextKey, value: (p: TeamProfile, isBarca: boolean) => number | null, format: MetricFormat, lowerIsBetter = false) => ({
    k,
    ours: value(barca, true),
    theirs: value(opponent, false),
    format,
    lowerIsBetter,
  });
  return [
    row("stage.tape.points", (p) => pointsPerMatch(p.overall), "ppg"),
    row("stage.tape.goals", (p) => perMatch(p.overall.goalsFor, p.overall.played), "perMatch"),
    row("stage.tape.conceded", (p) => perMatch(p.overall.goalsAgainst, p.overall.played), "perMatch", true),
    row("stage.tape.clean", (p) => perMatch(p.cleanSheets, p.overall.played), "share"),
    row("stage.tape.late", (p) => perMatch(p.halves.scoredSecond, p.halves.matches), "perMatch"),
    // Each side's record where this match is played: one at home, the other away.
    row("stage.tape.venue", (p, isBarca) => pointsPerMatch(isBarca === barcaAtHome ? p.home : p.away), "ppg"),
    row("stage.tape.form", (p) => pointsPerMatch(p.recent), "ppg"),
  ];
}

export function HeadToHead({
  barca,
  opponent,
  barcaAtHome,
  crest,
}: {
  barca: SideView;
  opponent: SideView;
  barcaAtHome: boolean;
  crest: string | null;
}) {
  const rows = tapeRows(barca.profile, opponent.profile, barcaAtHome);
  return (
    <section className="sx-tape sx-glass">
      <h3 className="sx-h">
        <T k="stage.tape.title" />
      </h3>
      <p className="sx-sub">
        <T k="stage.tape.note" />
      </p>
      <p className="sx-tape-teams" aria-hidden="true">
        <Crest url={BARCA_CREST_URL} size={40} fit />
        <Crest url={crest} size={40} fit />
      </p>
      <ul>
        {rows.map((row) => {
          if (row.ours === null || row.theirs === null) return null;
          const most = Math.max(row.ours, row.theirs) || 1;
          const level = row.ours === row.theirs;
          const oursAhead = !level && (row.lowerIsBetter ? row.ours < row.theirs : row.ours > row.theirs);
          const sides = [
            { who: "barca", value: row.ours, ahead: oursAhead },
            { who: "opponent", value: row.theirs, ahead: !level && !oursAhead },
          ];
          return (
            <li key={row.k}>
              <h4>
                <T k={row.k} vars={{ count: BRAIN_FORM_MATCHES }} />
              </h4>
              {sides.map((side) => (
                <p key={side.who} data-who={side.who} data-ahead={side.ahead ? "" : undefined}>
                  <b dir="ltr">{row.format === "share" ? percentOf(side.value) : side.value.toFixed(1)}</b>
                  <span aria-hidden="true">
                    <i style={fill(side.value / most)} />
                  </span>
                  <span className="sr-only">
                    {side.who === "barca" ? <T k="brain.side.barca" /> : <T k="stage.tape.them" />}
                  </span>
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
