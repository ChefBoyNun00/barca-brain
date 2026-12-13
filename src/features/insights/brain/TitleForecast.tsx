// The league played out to the end: Barça's chance of the title, the points to expect, who else
// can win it and the matches coming up. Server component; words switch language on the client.

import type { CSSProperties } from "react";
import { FORECAST_TITLE_TEAMS, FORECAST_TOP_PLACES } from "@/config/insights";
import { T } from "@/i18n/language";
import { Crest } from "../Face";
import { MatchDay, Team } from "../Localized";
import { percentOf, type SeasonOutlook } from "./forecast";
import { CountUp } from "./Motion";
import { Reveal } from "./Scroll";

const fill = (to: number, i = 0) => ({ "--to": to, "--i": i }) as CSSProperties;

export type RunInMatch = {
  id: string;
  kickoffAt: Date;
  isHome: boolean;
  opponent: { name: string; logoUrl: string | null };
  rank: number | null;
};

export function TitleForecast({
  outlook,
  now,
  runIn,
}: {
  outlook: SeasonOutlook;
  /** Barça's points and matches as the official table has them: it can be a day ahead of the results. */
  now: { points: number; played: number };
  runIn: RunInMatch[];
}) {
  const { team } = outlook;
  const contenders = outlook.table.slice(0, FORECAST_TITLE_TEAMS);
  return (
    <Reveal id="title" className="dz-chapter" labelledBy="title-title">
      <header className="dz-head">
        <h2 id="title-title" className="dz-title">
          <T k="stage.title.title" />
        </h2>
        <p className="dz-note">
          <T k="stage.title.note" vars={{ matches: outlook.remaining, runs: outlook.runs }} />
        </p>
      </header>

      <div className="sx-bento sx-title">
        <div className="sx-tile sx-champion">
          <span className="sx-ring sx-ring-huge" style={fill(team.champion)}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="43" />
              <circle cx="50" cy="50" r="43" pathLength={1} />
            </svg>
            <b dir="ltr">
              <CountUp text={percentOf(team.champion)} />
            </b>
          </span>
          <p>
            <T k="stage.title.champion" />
          </p>
        </div>
        <div className="sx-tile">
          <b className="sx-big" dir="ltr">
            <CountUp text={String(Math.round(team.projected))} />
          </b>
          <p>
            <T k="stage.title.projected" />
          </p>
          <small>
            <T k="stage.title.range" vars={{ low: team.low, high: team.high }} />
          </small>
        </div>
        <div className="sx-tile">
          <b className="sx-big" dir="ltr">
            <CountUp text={String(now.points)} />
          </b>
          <p>
            <T k="stage.title.now" vars={{ played: now.played }} />
          </p>
          <small>
            <T k="stage.title.top" vars={{ places: FORECAST_TOP_PLACES }} />{" "}
            <bdi dir="ltr">{percentOf(team.topPlaces)}</bdi>
          </small>
        </div>

        <div className="sx-tile sx-contenders">
          <h3 className="sx-h">
            <T k="stage.title.contenders" />
          </h3>
          <ol>
            {contenders.map((line, i) => (
              <li key={line.team.id} data-barca={line.isTeam ? "" : undefined}>
                <Crest url={line.team.logoUrl} size={32} fit />
                <span className="sx-contender-name">
                  <Team name={line.team.name} />
                </span>
                <b dir="ltr">{percentOf(line.champion)}</b>
                <span className="sx-meter" aria-hidden="true">
                  <i style={fill(line.champion, i)} />
                </span>
                <small>
                  <T k="stage.title.expected" vars={{ points: Math.round(line.projected) }} />
                </small>
              </li>
            ))}
          </ol>
        </div>

        {runIn.length > 0 && (
          <div className="sx-tile sx-runin">
            <h3 className="sx-h">
              <T k="stage.runin.title" vars={{ count: runIn.length }} />
            </h3>
            <ol>
              {runIn.map((match, i) => (
                <li key={match.id} style={fill(1, i)}>
                  <Crest url={match.opponent.logoUrl} size={48} fit />
                  <strong>
                    <Team name={match.opponent.name} />
                  </strong>
                  <span>
                    <T k={match.isHome ? "brain.tabs.home" : "brain.tabs.away"} />
                    {" · "}
                    <MatchDay date={match.kickoffAt} />
                  </span>
                  {match.rank !== null && (
                    <small>
                      <T k="stage.runin.place" vars={{ rank: match.rank }} />
                    </small>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </Reveal>
  );
}
