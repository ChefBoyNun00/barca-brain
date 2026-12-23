// The dossier's chapters about Barça themselves: identity, league map, game plan, how games go,
// pain points, match-winners and Europe. Server components; words switch language on the client.

import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import { RANK_MIN_SAMPLE } from "@/config/insights";
import { MOMENTS, type Moment } from "@/config/moments";
import type { SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import type { TextKey, TextVars } from "@/i18n/dictionary";
import { getJersey } from "../../squad/jersey-data";
import { ShirtBack } from "../../squad/ShirtBack";
import { Crest } from "../Face";
import { Person, TextWithPeople } from "../Person";
import { Competition, MatchDate, Score, Team } from "../Localized";
import { HalfBars, LeagueMap, Margins, PitchPlan, Radar, TitleRace } from "./charts";
import type { Defeat, Dossier, Gap, PlayerLine } from "./dossier";
import { CountUp } from "./Motion";
import { Reveal } from "./Scroll";
import { MetricName, MetricValue, RankText, WithTeam } from "./Words";

const index = (i: number) => ({ "--i": i }) as CSSProperties;

function Chapter({
  id,
  title,
  note,
  photo,
  children,
}: {
  id: string;
  title: TextKey;
  note?: ReactNode;
  photo?: Moment;
  children: ReactNode;
}) {
  return (
    <Reveal id={id} className="dz-chapter" labelledBy={`${id}-title`}>
      <header className="dz-head" data-photo={photo ? "" : undefined}>
        {photo && <Image className="dz-head-photo" src={photo.src} alt="" fill sizes="(min-width: 1152px) 1152px, 100vw" style={{ objectPosition: photo.focus }} />}
        <h2 id={`${id}-title`} className="dz-title">
          <T k={title} />
        </h2>
        {note && <p className="dz-note">{note}</p>}
      </header>
      {children}
    </Reveal>
  );
}

/** One big finding in words, above the picture that shows it. */
function Verdict({ k, vars }: { k: TextKey; vars?: TextVars }) {
  return (
    <p className="dz-verdict">
      <T k={k} vars={vars} />
    </p>
  );
}

/* ---------- Identity ---------- */

export function Identity({ dossier }: { dossier: Dossier }) {
  const axes = dossier.radar;
  const firsts = axes.filter((axis) => axis.rank === 1).length;
  const weakest = [...axes].sort((a, b) => a.score - b.score)[0];
  return (
    <Chapter id="identity" title="dossier.identity.title" note={<T k="dossier.identity.note" vars={{ teams: dossier.league.teams }} />}>
      <div className="dz-split">
        <Radar axes={axes} />
        <div className="dz-stack">
          {firsts > 0 && <Verdict k="dossier.identity.firsts" vars={{ count: firsts, total: axes.length }} />}
          {weakest && weakest.rank > 1 && (
            <p className="dz-card" data-tone="watch">
              <span className="dz-card-label">
                <T k="dossier.identity.weakest" />
              </span>
              <strong>
                <MetricName metric={weakest.metric} />
              </strong>
              <span>
                <RankText rank={weakest} />
                {" · "}
                <MetricValue value={weakest.value} format={weakest.format} />
              </span>
            </p>
          )}
        </div>
      </div>
    </Chapter>
  );
}

/* ---------- League map and title race ---------- */

function RaceVerdict({ dossier }: { dossier: Dossier }) {
  const last = (points: number[]) => points.at(-1) ?? 0;
  const barca = dossier.race.find((line) => line.isBarca);
  const rival = [...dossier.race].filter((line) => !line.isBarca).sort((a, b) => last(b.points) - last(a.points))[0];
  if (!barca || !rival) return null;
  const gap = last(barca.points) - last(rival.points);
  const one = Math.abs(gap) === 1;
  const k: TextKey =
    gap === 0 ? "dossier.race.level" : gap > 0 ? (one ? "dossier.race.leadOne" : "dossier.race.lead") : one ? "dossier.race.trailOne" : "dossier.race.trail";
  return (
    <p className="dz-verdict">
      <WithTeam k={k} opponent={rival.name} vars={{ gap: Math.abs(gap) }} />
    </p>
  );
}

export function Landscape({ dossier }: { dossier: Dossier }) {
  return (
    <Chapter id="map" title="dossier.map.title" note={<T k="dossier.map.note" />} photo={MOMENTS.campNouBowl}>
      <LeagueMap teams={dossier.field} average={dossier.average} />
      <div className="dz-sub">
        <h3 className="dz-h3">
          <T k="dossier.race.title" />
        </h3>
        <p className="dz-note">
          <T k="dossier.race.note" />
        </p>
        <RaceVerdict dossier={dossier} />
        <TitleRace lines={dossier.race} />
      </div>
    </Chapter>
  );
}

/* ---------- The game plan ---------- */

function Principle({
  name,
  figure,
  unit,
  i,
  vars,
  bare = false,
}: {
  name: "press" | "tempo" | "threats" | "risk";
  figure: string;
  unit: ReactNode;
  i: number;
  vars?: TextVars;
  /** Leaves the sentence out when the numbers would make it read wrong. */
  bare?: boolean;
}) {
  return (
    <li className="dz-principle" data-tone={name === "risk" ? "danger" : "edge"} style={index(i)}>
      <h3>
        <T k={`dossier.game.${name}.title`} />
      </h3>
      {!bare && (
        <p className="dz-principle-body">
          <T k={`dossier.game.${name}.body`} vars={vars} />
        </p>
      )}
      <p className="dz-principle-proof">
        <b dir="ltr">
          <CountUp text={figure} />
        </b>
        <span>{unit}</span>
      </p>
    </li>
  );
}

export function GamePlan({ dossier }: { dossier: Dossier }) {
  const { halves } = dossier.profile;
  const perMatch = (goals: number) => (halves.matches === 0 ? 0 : goals / halves.matches).toFixed(1);
  const rankOf = (metric: "scoredFirstHalf" | "scoredSecondHalf") => dossier.ranks.get(metric);
  const first = rankOf("scoredFirstHalf");
  const second = rankOf("scoredSecondHalf");
  const elsewhere = dossier.teamGoals - dossier.players.slice(0, 3).reduce((sum, p) => sum + p.goals, 0);
  return (
    <Chapter id="game" title="dossier.game.title" note={<T k="dossier.game.note" />} photo={MOMENTS.campNouNight}>
      <div className="dz-split">
        <PitchPlan />
        <ol className="dz-principles">
          <Principle
            name="press"
            i={0}
            figure={perMatch(halves.scoredFirst)}
            unit={
              <>
                <T k="dossier.game.press.unit" />
                {first && (
                  <>
                    {" · "}
                    <RankText rank={first} />
                  </>
                )}
              </>
            }
          />
          <Principle
            name="tempo"
            i={1}
            figure={perMatch(halves.scoredSecond)}
            unit={
              <>
                <T k="dossier.game.tempo.unit" />
                {second && (
                  <>
                    {" · "}
                    <RankText rank={second} />
                  </>
                )}
              </>
            }
          />
          <Principle
            name="threats"
            i={2}
            figure={String(dossier.scorerCount)}
            unit={<T k="dossier.game.threats.unit" />}
            vars={{ goals: elsewhere }}
            bare={elsewhere < 2}
          />
          <Principle
            name="risk"
            i={3}
            figure={`${dossier.concededIn}/${dossier.total.played}`}
            unit={<T k="dossier.game.risk.unit" />}
          />
        </ol>
      </div>
    </Chapter>
  );
}

/* ---------- How games go ---------- */

export function GameShape({ dossier }: { dossier: Dossier }) {
  const { margins, total, atBreak, halfAverages } = dossier;
  const { halves } = dossier.profile;
  const perMatch = (goals: number) => (halves.matches === 0 ? 0 : goals / halves.matches);
  const notBehind = {
    played: atBreak.leading.played + atBreak.level.played,
    won: atBreak.leading.won + atBreak.level.won,
  };
  const everyDefeatFromBehind = total.lost > 0 && atBreak.trailing.lost === total.lost;
  return (
    <Chapter id="matches" title="dossier.shape.title" note={<T k="dossier.shape.note" vars={{ played: total.played }} />}>
      <Verdict k={total.drawn === 0 ? "dossier.shape.noDraws" : "dossier.shape.big"} vars={{ big: margins.winBig, total: total.played }} />
      <Margins margins={margins} />

      <div className="dz-sub">
        <h3 className="dz-h3">
          <T k="dossier.halves.title" />
        </h3>
        <p className="dz-note">
          <T k="dossier.halves.note" />
        </p>
        <div className="dz-halves">
          <HalfBars
            title={<T k="dossier.halves.scored" />}
            rows={[
              { label: "dossier.halves.first", barca: perMatch(halves.scoredFirst), league: halfAverages.scoredFirst },
              { label: "dossier.halves.second", barca: perMatch(halves.scoredSecond), league: halfAverages.scoredSecond },
            ]}
          />
          <HalfBars
            title={<T k="dossier.halves.conceded" />}
            rows={[
              { label: "dossier.halves.first", barca: perMatch(halves.concededFirst), league: halfAverages.concededFirst },
              { label: "dossier.halves.second", barca: perMatch(halves.concededSecond), league: halfAverages.concededSecond },
            ]}
          />
        </div>
      </div>

      <div className="dz-sub">
        <h3 className="dz-h3">
          <T k="dossier.break.title" />
        </h3>
        {notBehind.played >= RANK_MIN_SAMPLE && (
          <Verdict
            k={notBehind.won === notBehind.played ? "dossier.break.safe" : "dossier.break.notBehind"}
            vars={{ played: notBehind.played, won: notBehind.won }}
          />
        )}
        {everyDefeatFromBehind && (
          <p className="dz-note">
            <T k="dossier.break.lesson" />
          </p>
        )}
        <ul className="dz-flow">
          {(["leading", "level", "trailing"] as const).map((state, i) => {
            const record = atBreak[state];
            return (
              <li key={state} style={index(i)}>
                <span className="dz-flow-name">
                  <T k={`dossier.break.${state}`} />
                </span>
                <span className="dz-flow-bar" aria-hidden="true">
                  {(["won", "drawn", "lost"] as const).map((result) =>
                    record[result] > 0 ? (
                      <i key={result} data-result={result} style={{ flexGrow: record[result] }}>
                        {record[result]}
                      </i>
                    ) : null,
                  )}
                </span>
                <span className="dz-flow-words">
                  <T k="dossier.break.record" vars={{ won: record.won, drawn: record.drawn, lost: record.lost }} />
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}

/* ---------- Pain points ---------- */

function GapCard({ gap, i }: { gap: Gap; i: number }) {
  const { rank, leader } = gap;
  return (
    <li className="dz-pain" style={index(i)}>
      <p className="dz-pain-rank" dir="ltr">
        {rank.rank}
        <small>/{rank.of}</small>
      </p>
      <h3>
        <MetricName metric={rank.key} />
      </h3>
      <p className="dz-note">
        <RankText rank={rank} />
      </p>
      <dl className="dz-target">
        <div data-who="barca">
          <dt>
            <Crest url={BARCA_CREST_URL} size={22} fit />
            <T k="brain.side.barca" />
          </dt>
          <dd>
            <MetricValue value={rank.value} format={rank.format} />
          </dd>
        </div>
        <div data-who="best">
          <dt>
            <Crest url={leader.logoUrl} size={22} fit />
            <span>
              <T k="dossier.pain.target" />
              {" · "}
              <Team name={leader.name} />
            </span>
          </dt>
          <dd>
            <MetricValue value={leader.value} format={rank.format} />
          </dd>
        </div>
      </dl>
    </li>
  );
}

function DefeatCard({ defeat }: { defeat: Defeat }) {
  return (
    <li className="dz-defeat">
      <Crest url={defeat.opponent.logoUrl} size={44} fit />
      <div>
        <p className="dz-defeat-team">
          <Team name={defeat.opponent.name} />
        </p>
        <p className="dz-note">
          <Competition name={defeat.competition} />
          {" · "}
          <T k={defeat.isHome ? "brain.tabs.home" : "brain.tabs.away"} />
          {" · "}
          <MatchDate date={defeat.kickoffAt} />
        </p>
        {defeat.halfTimeFor !== null && defeat.halfTimeAgainst !== null && (
          <p className="dz-note">
            <T k="dossier.pain.halfTime" />{" "}
            <Score goalsFor={defeat.halfTimeFor} goalsAgainst={defeat.halfTimeAgainst} />
          </p>
        )}
      </div>
      <p className="dz-defeat-score">
        <Score goalsFor={defeat.goalsFor} goalsAgainst={defeat.goalsAgainst} />
      </p>
    </li>
  );
}

export function PainPoints({ dossier }: { dossier: Dossier }) {
  const { gaps, defeats, dependence, teamGoals } = dossier;
  return (
    <Chapter id="pain" title="dossier.pain.title" note={<T k="dossier.pain.note" />}>
      {gaps.length > 0 ? (
        <ol className="dz-pains">
          {gaps.map((gap, i) => (
            <GapCard key={gap.rank.key} gap={gap} i={i} />
          ))}
        </ol>
      ) : (
        <Verdict k="dossier.pain.none" />
      )}

      {dependence && (
        <div className="dz-card dz-depend" data-tone="watch">
          <p className="dz-depend-figure" dir="ltr">
            <CountUp text={`${Math.round(dependence.share * 100)}%`} />
          </p>
          <div>
            <p className="dz-card-title">
              <TextWithPeople k="dossier.pain.depend" people={{ player: dependence.name }} />
            </p>
            <p className="dz-note">
              <T k="dossier.pain.dependNote" vars={{ goals: dependence.goals, total: teamGoals }} />
            </p>
          </div>
        </div>
      )}

      {defeats.length > 0 && (
        <div className="dz-sub">
          <h3 className="dz-h3">
            <T k="dossier.pain.defeats" />
          </h3>
          <ul className="dz-defeats">
            {defeats.map((defeat) => (
              <DefeatCard key={defeat.id} defeat={defeat} />
            ))}
          </ul>
        </div>
      )}
    </Chapter>
  );
}

/* ---------- Match-winners ---------- */

function PlayerCard({ player, squadPlayer, i }: { player: PlayerLine; squadPlayer: SquadPlayer | null; i: number }) {
  return (
    <li className="dz-player" data-lead={i === 0 ? "" : undefined} style={index(i)}>
      <ShirtBack jersey={getJersey(squadPlayer ?? player)} keeper={squadPlayer?.position === "GK"} className="dz-player-shirt" />
      <h3>
        <Person name={player.name} />
      </h3>
      <p className="dz-player-goals">
        <b dir="ltr">
          <CountUp text={String(player.goals)} />
        </b>
        <T k="dossier.players.goals" />
      </p>
      <p className="dz-player-share" aria-hidden="true">
        <i style={{ "--to": player.share } as CSSProperties} />
      </p>
      <p className="dz-note">
        <T k="dossier.players.share" vars={{ share: Math.round(player.share * 100) }} />
      </p>
      <p className="dz-note">
        {player.assists !== null && (
          <>
            <T k="dossier.players.assists" vars={{ assists: player.assists }} />
            {" · "}
          </>
        )}
        <T k="dossier.players.split" vars={{ league: player.league, europe: player.europe }} />
      </p>
    </li>
  );
}

export function Winners({ dossier, squadPlayers }: { dossier: Dossier; squadPlayers: Map<string, SquadPlayer> }) {
  return (
    <Chapter id="players" title="dossier.players.title" note={<T k="dossier.players.note" />} photo={MOMENTS.copaFinal}>
      <ol className="dz-players">
        {dossier.players.map((player, i) => (
          <PlayerCard key={player.name} player={player} squadPlayer={squadPlayers.get(player.name) ?? null} i={i} />
        ))}
      </ol>
    </Chapter>
  );
}

/* ---------- League against Europe ---------- */

export function Europe({ dossier }: { dossier: Dossier }) {
  const europe = dossier.competitions.filter((c) => !c.isLeague);
  const lines = [dossier.league, ...europe];
  if (europe.length === 0) return null;
  const per = (total: number, played: number) => (played === 0 ? 0 : total / played).toFixed(1);
  const rows: { k: TextKey; value: (line: (typeof lines)[number]) => ReactNode }[] = [
    { k: "dossier.europe.scored", value: (l) => per(l.record.goalsFor, l.record.played) },
    { k: "dossier.europe.conceded", value: (l) => per(l.record.goalsAgainst, l.record.played) },
    { k: "dossier.europe.points", value: (l) => per(l.record.points, l.record.played) },
    { k: "dossier.europe.position", value: (l) => (l.position === null ? "–" : <T k="dossier.europe.of" vars={{ rank: l.position, teams: l.teams }} />) },
  ];
  const league = dossier.league.record;
  const cup = europe[0];
  const harder = cup && cup.record.goalsAgainst / cup.record.played > league.goalsAgainst / league.played;
  return (
    <Chapter id="europe" title="dossier.europe.title">
      {cup && harder && (
        <Verdict
          k="dossier.europe.harder"
          vars={{ europe: per(cup.record.goalsAgainst, cup.record.played), league: per(league.goalsAgainst, league.played) }}
        />
      )}
      <table className="dz-table">
        <thead>
          <tr>
            <td />
            {lines.map((line) => (
              <th key={line.competitionId} scope="col">
                <Competition name={line.competition} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.k}>
              <th scope="row">
                <T k={row.k} />
              </th>
              {lines.map((line) => (
                <td key={line.competitionId}>{row.value(line)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Chapter>
  );
}
