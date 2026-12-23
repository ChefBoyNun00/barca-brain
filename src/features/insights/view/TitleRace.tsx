// The title: Barça's chance in one ring, the race so far, and the matches that decide the rest.

import type { CSSProperties } from "react";
import { T } from "@/i18n/language";
import type { TextKey } from "@/i18n/dictionary";
import type { RaceLine } from "../brain/dossier";
import { percentOf, type SeasonOutlook } from "../brain/forecast";
import { WithTeam } from "../brain/Words";
import { Crest } from "../Face";
import { MatchDay, Team } from "../Localized";
import { RaceChart } from "./RaceChart";
import { SceneCount } from "./SceneCount";
import { SceneHead } from "./SceneHead";
import { Sheet } from "./Sheet";

export type RunInMatch = {
  id: string;
  kickoffAt: Date;
  isHome: boolean;
  opponent: { name: string; logoUrl: string | null };
  rank: number | null;
};

/** "8 points clear of Real Madrid.": Barça against the best of the rest. */
function Lead({ race }: { race: RaceLine[] }) {
  const last = (line: RaceLine) => line.points.at(-1) ?? 0;
  const barca = race.find((line) => line.isBarca);
  const rival = race.filter((line) => !line.isBarca).sort((a, b) => last(b) - last(a))[0];
  if (!barca || !rival) return null;
  const gap = last(barca) - last(rival);
  const one = Math.abs(gap) === 1 ? "One" : "";
  const k = (gap === 0 ? "dossier.race.level" : `dossier.race.${gap > 0 ? "lead" : "trail"}${one}`) as TextKey;
  return <WithTeam k={k} opponent={rival.name} vars={{ gap: Math.abs(gap) }} />;
}

export function TitleRace({ race, outlook, runIn }: { race: RaceLine[]; outlook: SeasonOutlook | null; runIn: RunInMatch[] }) {
  return (
    <>
      <SceneHead
        id="title"
        title={<T k="dossier.race.title" />}
        note={<Lead race={race} />}
        info={
          outlook && (
            <p>
              <T k="stage.title.note" vars={{ matches: outlook.remaining, runs: outlook.runs }} />
            </p>
          )
        }
      />
      <div className="iv-title-grid" data-alone={outlook ? undefined : ""}>
        {outlook && (
          <div className="iv-chance">
            <div className="iv-ring" style={{ "--to": outlook.team.champion } as CSSProperties}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="45" />
                <circle cx="50" cy="50" r="45" pathLength={1} />
              </svg>
              <b dir="ltr">
                <SceneCount text={percentOf(outlook.team.champion)} />
              </b>
            </div>
            <div>
              <p className="iv-chance-label">
                <T k="stage.title.champion" />
              </p>
              <p className="iv-chance-points">
                <b dir="ltr">
                  <SceneCount text={String(Math.round(outlook.team.projected))} />
                </b>
                <span>
                  <T k="stage.title.projected" />
                  <small>
                    <T k="stage.title.range" vars={{ low: outlook.team.low, high: outlook.team.high }} />
                  </small>
                </span>
              </p>
            </div>
          </div>
        )}
        <RaceChart lines={race} />
      </div>
      {runIn.length > 0 && (
        <Sheet
          label="stage.runin.title"
          vars={{ count: runIn.length }}
          triggerClass="iv-runin-open"
          trigger={
            <>
              <span>
                <T k="stage.runin.title" vars={{ count: runIn.length }} />
              </span>
              {runIn.map((match) => (
                <Crest key={match.id} url={match.opponent.logoUrl} size={28} />
              ))}
            </>
          }
        >
          <RunIn matches={runIn} />
        </Sheet>
      )}
    </>
  );
}

function RunIn({ matches }: { matches: RunInMatch[] }) {
  return (
    <ol className="iv-runin">
      {matches.map((match) => (
        <li key={match.id}>
          <Crest url={match.opponent.logoUrl} size={44} />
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
  );
}
