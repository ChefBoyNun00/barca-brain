// The season in big numbers: a grid of the counts fans quote, from every competition. Server
// component; words and scores switch language on the client.

import type { CSSProperties, ReactNode } from "react";
import type { SquadPlayer } from "@/domain/home";
import type { TextKey, TextVars } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { getJersey } from "../../squad/jersey-data";
import { ShirtBack } from "../../squad/ShirtBack";
import { Crest } from "../Face";
import { Score, Team } from "../Localized";
import { Person } from "../Person";
import type { PlayerLine } from "./dossier";
import { percentOf } from "./forecast";
import { CountUp } from "./Motion";
import type { Numbers } from "./numbers";
import type { TeamRecord } from "./profile";
import { Reveal } from "./Scroll";

function Tile({ figure, label, sub, tone, i }: { figure: string; label: TextKey; sub?: ReactNode; tone?: string; i: number }) {
  return (
    <li className="sx-tile" data-tone={tone} style={{ "--i": i } as CSSProperties}>
      <b className="sx-big" dir="ltr">
        <CountUp text={figure} />
      </b>
      <p>
        <T k={label} />
      </p>
      {sub && <small>{sub}</small>}
    </li>
  );
}

const text = (k: TextKey, vars?: TextVars) => <T k={k} vars={vars} />;

function Venue({ k, record }: { k: TextKey; record: TeamRecord }) {
  if (record.played === 0) return null;
  return (
    <div className="sx-venue">
      <p>
        <T k={k} />
      </p>
      <span className="sx-split-bar" aria-hidden="true">
        <i data-who="win" style={{ flexGrow: record.won }} />
        <i data-who="draw" style={{ flexGrow: record.drawn }} />
        <i data-who="loss" style={{ flexGrow: record.lost }} />
      </span>
      <small>
        <T k="stage.num.record" vars={{ won: record.won, drawn: record.drawn, lost: record.lost }} />
      </small>
    </div>
  );
}

export function SeasonTiles({
  numbers,
  involved,
  player,
}: {
  numbers: Numbers;
  /** The player with the most goals and assists together. */
  involved: PlayerLine | null;
  /** The same player in the squad list, for the shirt; null when the two sources can't be matched. */
  player: SquadPlayer | null;
}) {
  const { total, biggestWin } = numbers;
  const run = numbers.winRun >= 2 ? numbers.winRun : null;
  return (
    <Reveal id="numbers" className="dz-chapter" labelledBy="numbers-title">
      <header className="dz-head">
        <h2 id="numbers-title" className="dz-title">
          <T k="stage.num.title" />
        </h2>
        <p className="dz-note">
          <T k="stage.num.note" />
        </p>
      </header>
      <ul className="sx-bento sx-numbers">
        {run !== null && (
          <Tile i={0} tone="hero" figure={String(run)} label="stage.num.winRun" sub={text("stage.num.longest", { count: numbers.longestWinRun })} />
        )}
        {involved && (
          <li className="sx-tile sx-involved" style={{ "--i": 1 } as CSSProperties}>
            <ShirtBack jersey={getJersey(player ?? involved)} keeper={player?.position === "GK"} className="sx-involved-shirt" />
            <span className="sx-tag">
              <T k="stage.num.involved" />
            </span>
            <strong>
              <Person name={involved.name} />
            </strong>
            <small>
              <T k="stage.num.involvedNote" vars={{ goals: involved.goals, assists: involved.assists ?? 0 }} />
            </small>
          </li>
        )}
        <Tile i={2} figure={String(total.goalsFor)} label="stage.num.goals" sub={text("stage.num.played", { played: total.played })} />
        {numbers.unbeatenRun >= 2 && numbers.unbeatenRun > (run ?? 0) && <Tile i={3} figure={String(numbers.unbeatenRun)} label="stage.num.unbeaten" />}
        {numbers.scoringRun >= 2 && <Tile i={4} figure={String(numbers.scoringRun)} label="stage.num.scoring" />}
        {numbers.lateShare !== null && <Tile i={5} figure={percentOf(numbers.lateShare)} label="stage.num.late" />}
        {numbers.comeback.matches > 0 && (
          <Tile
            i={6}
            figure={String(numbers.comeback.points)}
            label="stage.num.comeback"
            sub={text("stage.num.comebackFrom", { count: numbers.comeback.matches })}
          />
        )}
        <Tile i={7} figure={String(numbers.cleanSheets)} label="stage.num.clean" />
        <Tile i={8} figure={String(numbers.threeOrMore)} label="stage.num.three" />
        {biggestWin && (
          <li className="sx-tile sx-biggest" style={{ "--i": 9 } as CSSProperties}>
            <span className="sx-tag">
              <T k="stage.num.biggest" />
            </span>
            <Crest url={biggestWin.opponent.logoUrl} size={72} fit />
            <b className="sx-big">
              <Score goalsFor={biggestWin.goalsFor} goalsAgainst={biggestWin.goalsAgainst} />
            </b>
            <p>
              <Team name={biggestWin.opponent.name} />
            </p>
          </li>
        )}
        <li className="sx-tile sx-venues" style={{ "--i": 10 } as CSSProperties}>
          <Venue k="stage.num.home" record={numbers.home} />
          <Venue k="stage.num.away" record={numbers.away} />
        </li>
      </ul>
    </Reveal>
  );
}
