import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { FORM_MIN_MATCHES, FORM_WINDOW, GOAL_TIME_BUCKETS } from "@/config/match-stats";
import { BARCA_CREST_URL } from "@/config/display";
import { STADIUM_PHOTO } from "@/config/photos";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import type { Record3 } from "../stats/season-stats";
import { GoalTimingChart, MomentumChart, SubstitutionTimeline, XgByMatchChart } from "./charts";
import { Crest, Face } from "./Face";
import { crestFinder, matchPhotos } from "./faces";
import { getInsightsData } from "./get-insights-data";
import {
  buildGameState,
  buildMomentum,
  buildTalkingPoints,
  getTableContext,
  summariseHeadToHead,
  type Momentum,
  type Rates,
  type TalkingPoint,
} from "./insights";
import { InsightsTabs } from "./InsightsTabs";
import { FormCrests, Kickoff, MeetingList, Score, Team, TextWithTeam, type CrestResult } from "./Localized";
import {
  BlockMap,
  FormationPicture,
  LanesMap,
  PressingPicture,
  ShapeMap,
  ShotLegend,
  ShotMap,
  TiltPicture,
} from "./pitch";
import { PlayerCardList, PlayerSheets, PlayerTiles } from "./players";
import { ShapeFaces } from "./ShapeFaces";
import { Sheet, SheetButton } from "./Sheet";
import {
  buildCoach,
  buildPlayers,
  buildShape,
  buildStyle,
  type ChanceMix,
  type CoachProfile,
  type ReportedMatch,
  type Shape,
  type SituationKey,
  type TeamStyle,
} from "./tactics";

const one = (value: number) => value.toFixed(1);
const two = (value: number) => value.toFixed(2);
const pct = (value: number | null) => (value === null ? null : `${value}%`);
/** Rounded to `places`, without a trailing ".0" on a whole number (21, not 21.0). */
const num = (value: number | null, places = 1) =>
  value === null ? null : Number.isInteger(Number(value.toFixed(places))) ? String(Math.round(value)) : value.toFixed(places);
/** A signed figure with a true minus sign, not a hyphen. */
const signed = (value: number) => formatSigned(value).replace("-", "−");

/* ---------- Building blocks ---------- */

/**
 * One card in a deck: a picture, a name, one figure and one plain line. The whole card is a
 * button (its title's button stretches over it); tapping opens a sheet with the full detail.
 */
function Card({
  id,
  title,
  titleVars,
  figure,
  line,
  picture,
  wide,
  children,
}: {
  id: string;
  title: TextKey;
  titleVars?: Record<string, string | number>;
  figure?: ReactNode;
  line?: ReactNode;
  picture?: ReactNode;
  wide?: boolean;
  /** The detail, shown in the sheet. */
  children: ReactNode;
}) {
  const sheet = `sheet-${id}`;
  return (
    <li className="ins-card" data-wide={wide ? "" : undefined}>
      {picture && (
        <div className="ins-card-picture" aria-hidden="true">
          {picture}
        </div>
      )}
      <div className="ins-card-text">
        <h3 className="ins-card-title">
          <SheetButton target={sheet} className="ins-card-open">
            <T k={title} vars={titleVars} />
          </SheetButton>
        </h3>
        {figure && <p className="ins-card-figure">{figure}</p>}
        {line && <p className="ins-card-line">{line}</p>}
      </div>
      <span className="ins-card-more" aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <path d="M8 3 V13 M3 8 H13" />
        </svg>
      </span>
      <Sheet id={sheet} title={<T k={title} vars={titleVars} />}>
        {children}
      </Sheet>
    </li>
  );
}

function Deck({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={`ins-deck ${className ?? ""}`}>{children}</ul>;
}

/** A figure, its proper name, and one plain line saying what it means. */
function Metric({
  label,
  hint,
  value,
  vars,
}: {
  label: TextKey;
  hint: TextKey;
  value: string | null;
  vars?: Record<string, string | number>;
}) {
  if (value === null) return null;
  return (
    <div className="num-tile ins-tile">
      <span className="num-tile-value">{value}</span>
      <span className="num-tile-label">
        <T k={label} />
      </span>
      <span className="ins-tile-hint">
        <T k={hint} vars={vars} />
      </span>
    </div>
  );
}

function Tiles({ children }: { children: ReactNode }) {
  return <div className="num-grid ins-tiles">{children}</div>;
}

function Note({ children }: { children: ReactNode }) {
  return <p className="section-note ins-sheet-note">{children}</p>;
}

/** A picture with its caption. `id` names the caption, so the picture inside can point to it. */
function Figure({ title, note, children, id }: { title: TextKey; note?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <figure className="ins-figure">
      <figcaption className="ins-chart-head" id={id}>
        <span className="ins-h3">
          <T k={title} />
        </span>
        {note && <span className="ins-chart-note">{note}</span>}
      </figcaption>
      {children}
    </figure>
  );
}

/** Small columns for a card's picture. `mark` picks out one column. */
function MiniBars({ values, mark, labels }: { values: number[]; mark?: number; labels?: ReactNode[] }) {
  const most = Math.max(...values, 0.0001);
  return (
    <span className="ins-minibars" style={{ "--count": values.length } as CSSProperties}>
      {values.map((value, index) => (
        <span key={index} className="ins-minibar" data-mark={index === mark ? "" : undefined}>
          <span className="ins-minibar-fill" style={{ "--h": `${(value / most) * 100}%` } as CSSProperties} />
          {labels?.[index] !== undefined && <span className="ins-minibar-label">{labels[index]}</span>}
        </span>
      ))}
    </span>
  );
}

/** Faces in a row, overlapping: the picture on a card about several players. */
function FaceStack({ names, photos, tone }: { names: string[]; photos: Map<string, string>; tone?: "opponent" }) {
  return (
    <span className="ins-face-stack">
      {names.map((name) => (
        <Face key={name} name={name} photo={photos.get(name) ?? null} size={44} tone={tone} />
      ))}
    </span>
  );
}

/* ---------- The verdict at the top ---------- */

function reasonVars(momentum: Momentum): Record<string, string | number> {
  const { recent, before } = momentum;
  if (!before) return {};
  const xgDiff = (rates: Rates) =>
    rates.xgFor === null || rates.xgAgainst === null ? "–" : formatSigned(Number(two(rates.xgFor - rates.xgAgainst)));
  return momentum.reason === "xg"
    ? { recent: xgDiff(recent), before: xgDiff(before), window: FORM_WINDOW }
    : { recent: one(recent.pointsPerMatch), before: one(before.pointsPerMatch), window: FORM_WINDOW, count: before.matches };
}

function reasonKey(momentum: Momentum): TextKey {
  if (momentum.verdict === "early") return "insights.reason.early";
  if (momentum.reason === "none") return "insights.reason.none";
  return momentum.reason === "xg" ? "insights.reason.xg" : "insights.reason.points";
}

function CompareTable({ momentum }: { momentum: Momentum }) {
  const { recent, before } = momentum;
  if (!before) return null;
  const rows: { label: TextKey; recent: number | null; before: number | null; higherIsBetter: boolean; places: number }[] = [
    { label: "insights.compare.points", recent: recent.pointsPerMatch, before: before.pointsPerMatch, higherIsBetter: true, places: 1 },
    { label: "insights.compare.goalsFor", recent: recent.goalsFor, before: before.goalsFor, higherIsBetter: true, places: 1 },
    { label: "insights.compare.goalsAgainst", recent: recent.goalsAgainst, before: before.goalsAgainst, higherIsBetter: false, places: 1 },
    { label: "insights.compare.xgFor", recent: recent.xgFor, before: before.xgFor, higherIsBetter: true, places: 2 },
    { label: "insights.compare.xgAgainst", recent: recent.xgAgainst, before: before.xgAgainst, higherIsBetter: false, places: 2 },
  ];
  return (
    <table className="ins-compare">
      <thead>
        <tr>
          <th scope="col">
            <T k="insights.compare.measure" />
          </th>
          <th scope="col">
            <T k="insights.compare.recent" vars={{ window: FORM_WINDOW }} />
          </th>
          <th scope="col">
            <T k="insights.compare.before" />
          </th>
          <th scope="col">
            <span className="sr-only">
              <T k="insights.change.same" />
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows
          .filter((row) => row.recent !== null && row.before !== null)
          .map((row) => {
            const now = Number((row.recent ?? 0).toFixed(row.places));
            const then = Number((row.before ?? 0).toFixed(row.places));
            const change = now === then ? "same" : now > then === row.higherIsBetter ? "better" : "worse";
            return (
              <tr key={row.label}>
                <th scope="row">
                  <T k={row.label} />
                </th>
                <td>{now.toFixed(row.places)}</td>
                <td>{then.toFixed(row.places)}</td>
                <td data-change={change}>
                  <T k={`insights.change.${change}`} />
                </td>
              </tr>
            );
          })}
      </tbody>
    </table>
  );
}

function TableLine({ table }: { table: ReturnType<typeof getTableContext> }) {
  if (!table) return null;
  const key: TextKey =
    table.rank === 1
      ? table.gap === 0
        ? "insights.table.topLevel"
        : "insights.table.top"
      : table.gap === 0
        ? "insights.table.chasingLevel"
        : "insights.table.chasing";
  return (
    <p className="ins-table-line">
      <TextWithTeam k={key} opponent={table.rival} vars={{ rank: table.rank, gap: table.gap }} />
    </p>
  );
}

/* ---------- Team style: the same cards for Barça and for the next opponent ---------- */

const SITUATIONS: SituationKey[] = ["open-play", "fast-break", "set-piece", "penalty"];

function ChanceMixBars({ attack, defence }: { attack: ChanceMix | null; defence: ChanceMix | null }) {
  const rows = [
    { key: "tac.mix.attack" as const, mix: attack },
    { key: "tac.mix.defence" as const, mix: defence },
  ].filter((row): row is { key: "tac.mix.attack" | "tac.mix.defence"; mix: ChanceMix } => row.mix !== null);
  if (rows.length === 0) return null;
  return (
    <Figure title="tac.mix.title" note={<T k="tac.mix.note" />}>
      <p className="ins-legend">
        {SITUATIONS.map((situation) => (
          <span key={situation} className="mix-key" data-situation={situation}>
            <T k={`tac.situation.${situation}`} />
          </span>
        ))}
      </p>
      {rows.map((row) => (
        <div key={row.key} className="mix-row">
          <p className="mix-label">
            <T k={row.key} />{" "}
            <span className="ins-chart-note">
              <T k="tac.mix.total" vars={{ shots: row.mix.shots, xg: one(row.mix.xg) }} />
            </span>
          </p>
          <div className="mix-bar">
            {SITUATIONS.filter((situation) => row.mix.bySituation[situation] > 0).map((situation) => (
              <span
                key={situation}
                data-situation={situation}
                style={{ flexGrow: row.mix.bySituation[situation] } as CSSProperties}
                title={`${row.mix.bySituation[situation]}%`}
              >
                {row.mix.bySituation[situation] >= 7 && <span>{row.mix.bySituation[situation]}%</span>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </Figure>
  );
}

function XgVerdict({ kind, figure, body, tone }: { kind: "finishing" | "keeping"; figure: number; body: ReactNode; tone: ReactNode }) {
  return (
    <div>
      <h4 className="ins-h3">
        <T k={`tac.${kind}.title`} />
      </h4>
      <p className="ins-verdict-figure">{signed(Number(one(figure)))}</p>
      <p>
        {body} {tone}
      </p>
    </div>
  );
}

function Point({ point }: { point: TalkingPoint }) {
  switch (point.kind) {
    case "mostBall":
      return <TextWithTeam k="insights.point.mostBall" opponent={point.opponent} vars={{ possession: point.possession }} />;
    case "biggestXg":
      return <TextWithTeam k="insights.point.biggestXg" opponent={point.opponent} vars={{ xg: two(point.xg) }} />;
    case "betterChances":
      return <T k="insights.point.betterChances" vars={{ count: point.count, total: point.total }} />;
    case "cleanSheets":
      return <T k="insights.point.cleanSheets" vars={{ count: point.count, total: point.total }} />;
    case "secondHalfTeam":
      return <T k="insights.point.secondHalfTeam" vars={{ share: point.share }} />;
    case "scoredEvery":
      return <T k="insights.point.scoredEvery" vars={{ count: point.count }} />;
    case "scoringRun":
      return <T k="insights.point.scoringRun" vars={{ count: point.count }} />;
  }
}

const tone = (difference: number) => (Math.abs(difference) < 2 ? "even" : difference > 0 ? "over" : "under");

/** The style cards. `id` prefixes every sheet id: the page shows these for Barça and the opponent. */
function StyleCards({
  id,
  style,
  shape,
  matches,
  points,
}: {
  id: string;
  style: TeamStyle;
  shape: Shape;
  matches?: ReportedMatch[];
  points?: TalkingPoint[];
}) {
  const lanes = style.lanes;
  const topLane = lanes
    ? (["left", "centre", "right"] as const).reduce((best, lane) => (lanes[lane] > lanes[best] ? lane : best), "centre" as const)
    : null;
  const finishingDiff = style.finishing ? style.finishing.goals - style.finishing.xg : 0;
  const keepingDiff = style.keeping ? style.keeping.xg - style.keeping.conceded : 0;
  const timing = style.goalTiming;
  const peak = timing?.reduce((best, bucket) => (bucket.scored > best.scored ? bucket : best)) ?? null;
  const peakIndex = timing && peak ? timing.indexOf(peak) : -1;

  return (
    <>
      {style.possession !== null && (
        <Card
          id={`${id}-ball`}
          title="tac.inPossession"
          figure={pct(style.possession)}
          line={style.fieldTilt !== null ? <T k="tac.card.withBall" vars={{ tilt: style.fieldTilt }} /> : <T k="tac.m.possessionHint" />}
          picture={style.fieldTilt !== null ? <TiltPicture share={style.fieldTilt} /> : undefined}
        >
          <Note>
            <T k="tac.inPossession.note" />
          </Note>
          <Tiles>
            <Metric label="tac.m.possession" hint="tac.m.possessionHint" value={pct(style.possession)} />
            <Metric label="tac.m.passes" hint="tac.m.passesHint" value={num(style.passes, 0)} vars={{ accuracy: style.passAccuracy ?? "–" }} />
            <Metric label="tac.m.buildUp" hint="tac.m.buildUpHint" value={pct(style.ownHalfShare)} />
            <Metric label="tac.m.direct" hint="tac.m.directHint" value={pct(style.longBallShare)} />
            <Metric label="tac.m.tilt" hint="tac.m.tiltHint" value={pct(style.fieldTilt)} />
          </Tiles>
          {style.fieldTilt !== null && (
            <Figure title="tac.tilt.title">
              <TiltPicture share={style.fieldTilt} label="tac.tilt.caption" />
            </Figure>
          )}
        </Card>
      )}

      {lanes && topLane && (
        <Card
          id={`${id}-lanes`}
          title="tac.lanes.title"
          figure={`${lanes[topLane]}%`}
          line={<T k={`tac.card.lane.${topLane}`} />}
          picture={<LanesMap lanes={lanes} />}
        >
          <Figure id={`${id}-lanes-fig`} title="tac.lanes.title" note={<T k="tac.lanes.note" />}>
            <LanesMap lanes={lanes} labelledBy={`${id}-lanes-fig`} />
          </Figure>
          <Tiles>
            <Metric label="tac.m.boxTouches" hint="tac.m.boxTouchesHint" value={num(style.boxTouches, 0)} />
            <Metric label="tac.m.crosses" hint="tac.m.crossesHint" value={num(style.crosses)} />
          </Tiles>
        </Card>
      )}

      {style.ppda !== null && (
        <Card
          id={`${id}-press`}
          title="tac.outOfPossession"
          figure={num(style.ppda)}
          line={<T k="tac.card.press" />}
          picture={<PressingPicture ppda={style.ppda} />}
        >
          <Note>
            <T k="tac.outOfPossession.note" />
          </Note>
          <Tiles>
            <Metric label="tac.m.ppda" hint="tac.m.ppdaHint" value={num(style.ppda)} />
            <Metric label="tac.m.oppAccuracy" hint="tac.m.oppAccuracyHint" value={pct(style.opponentPassAccuracy)} />
            <Metric label="tac.m.ballWins" hint="tac.m.ballWinsHint" value={num(style.ballWins)} />
            <Metric label="tac.m.recoveries" hint="tac.m.recoveriesHint" value={num(style.recoveries, 0)} />
            <Metric label="tac.m.offsides" hint="tac.m.offsidesHint" value={num(style.offsidesWon)} />
            <Metric label="tac.m.lineHeight" hint="tac.m.lineHeightHint" value={shape.lineHeight === null ? null : `${shape.lineHeight} m`} />
          </Tiles>
          <div className="ins-visuals">
            <Figure title="tac.ppda.title">
              <PressingPicture ppda={style.ppda} label="tac.ppda.caption" />
            </Figure>
            {shape.lineHeight !== null && shape.length !== null && (
              <Figure
                id={`${id}-block`}
                title="tac.block.title"
                note={<T k="tac.block.note" vars={{ height: shape.lineHeight, length: shape.length }} />}
              >
                <BlockMap lineHeight={shape.lineHeight} length={shape.length} labelledBy={`${id}-block`} />
              </Figure>
            )}
          </div>
        </Card>
      )}

      {style.xgFor !== null && (
        <Card
          id={`${id}-chances`}
          title="tac.chances"
          figure={
            <>
              {num(style.xgFor, 2)} <span className="ins-card-figure-unit">xG</span>
            </>
          }
          line={<T k="tac.card.chances" vars={{ against: num(style.xgAgainst, 2) ?? "–", shots: num(style.shots) ?? "–" }} />}
          picture={style.shotsFor.length > 0 ? <ShotMap shots={style.shotsFor} side="for" /> : undefined}
        >
          <Note>
            <T k="tac.chances.note" />
          </Note>
          <Tiles>
            <Metric label="tac.m.xgFor" hint="tac.m.xgForHint" value={num(style.xgFor, 2)} />
            <Metric label="tac.m.xgAgainst" hint="tac.m.xgAgainstHint" value={num(style.xgAgainst, 2)} />
            <Metric label="tac.m.shots" hint="tac.m.shotsHint" value={num(style.shots)} vars={{ against: num(style.shotsAgainst) ?? "–" }} />
            <Metric label="tac.m.quality" hint="tac.m.qualityHint" value={num(style.attack?.xgPerShot ?? null, 2)} />
            <Metric label="tac.m.inBox" hint="tac.m.inBoxHint" value={pct(style.attack?.insideBox ?? null)} />
            <Metric label="tac.m.bigChances" hint="tac.m.bigChancesHint" value={num(style.bigChances)} vars={{ against: num(style.bigChancesAgainst) ?? "–" }} />
          </Tiles>
          <ChanceMixBars attack={style.attack} defence={style.defence} />
          <div className="ins-visuals">
            {style.shotsFor.length > 0 && (
              <Figure id={`${id}-shots-for`} title="tac.shots.forTitle" note={<T k="tac.shots.forNote" vars={{ count: style.shotsFor.length }} />}>
                <ShotLegend side="for" />
                <ShotMap shots={style.shotsFor} side="for" labelledBy={`${id}-shots-for`} />
              </Figure>
            )}
            {style.shotsAgainstList.length > 0 && (
              <Figure
                id={`${id}-shots-against`}
                title="tac.shots.againstTitle"
                note={<T k="tac.shots.againstNote" vars={{ count: style.shotsAgainstList.length }} />}
              >
                <ShotLegend side="against" />
                <ShotMap shots={style.shotsAgainstList} side="against" labelledBy={`${id}-shots-against`} />
              </Figure>
            )}
          </div>
          {matches && <XgByMatchChart matches={matches} />}
        </Card>
      )}

      {style.finishing && (
        <Card
          id={`${id}-finishing`}
          title="tac.finishing.title"
          figure={signed(Number(one(finishingDiff)))}
          line={<T k="tac.finishing.body" vars={{ goals: style.finishing.goals, xg: one(style.finishing.xg) }} />}
          picture={
            <MiniBars
              values={[style.finishing.goals, style.finishing.xg]}
              mark={0}
              labels={[<T key="g" k="tac.card.goals" />, "xG"]}
            />
          }
        >
          <div className="ins-verdicts">
            <XgVerdict
              kind="finishing"
              figure={finishingDiff}
              body={<T k="tac.finishing.body" vars={{ goals: style.finishing.goals, xg: one(style.finishing.xg) }} />}
              tone={<T k={`tac.finishing.${tone(finishingDiff)}`} vars={{ diff: one(Math.abs(finishingDiff)) }} />}
            />
            {style.keeping && (
              <XgVerdict
                kind="keeping"
                figure={keepingDiff}
                body={<T k="tac.keeping.body" vars={{ conceded: style.keeping.conceded, xg: one(style.keeping.xg) }} />}
                tone={<T k={`tac.keeping.${tone(keepingDiff)}`} vars={{ diff: one(Math.abs(keepingDiff)) }} />}
              />
            )}
          </div>
        </Card>
      )}

      {(style.momentum || timing) && (
        <Card
          id={`${id}-phases`}
          title="tac.phases"
          figure={peak && peak.scored > 0 ? `${peak.from}–${peak.to}′` : undefined}
          line={
            peak && peak.scored > 0 ? (
              <T k="tac.card.phases" vars={{ scored: peak.scored, conceded: peak.conceded }} />
            ) : (
              <T k="tac.phases.note" />
            )
          }
          picture={
            timing ? (
              <MiniBars values={timing.map((bucket) => bucket.scored)} mark={peakIndex} labels={timing.map((bucket) => `${bucket.to}′`)} />
            ) : undefined
          }
        >
          <Note>
            <T k="tac.phases.note" />
          </Note>
          <div className="ins-stack">
            {style.momentum && <MomentumChart momentum={style.momentum} buckets={GOAL_TIME_BUCKETS} />}
            {timing && <GoalTimingChart timing={timing} matches={style.matches} />}
          </div>
        </Card>
      )}

      {points && points.length > 0 && (
        <Card
          id={`${id}-points`}
          title="insights.points.title"
          line={
            <span className="ins-card-points">
              {points.slice(0, 2).map((point) => (
                <span key={point.kind}>
                  <Point point={point} />
                </span>
              ))}
            </span>
          }
          wide
        >
          <ul className="ins-points">
            {points.map((point) => (
              <li key={point.kind}>
                <Point point={point} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/* ---------- Shape and passing ---------- */

function Formations({ formations, title }: { formations: { formation: string; count: number }[]; title: TextKey }) {
  if (formations.length === 0) return null;
  const most = formations[0]?.count ?? 1;
  return (
    <div className="ins-block">
      <h4 className="ins-h3">
        <T k={title} />
      </h4>
      <ul className="ins-formations">
        {formations.map(({ formation, count }) => (
          <li key={formation}>
            <span className="ins-formation-name" dir="ltr">
              {formation}
            </span>
            <span className="ins-formation-bar" aria-hidden="true">
              <span style={{ width: `${(count / most) * 100}%` }} />
            </span>
            <span className="ins-formation-count">
              <T k="tac.matchesCount" vars={{ count }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ShiftedPlayer = Shape["players"][number] & { shift: NonNullable<Shape["players"][number]["shift"]> };
const shiftedOf = (shape: Shape) => shape.players.filter((player): player is ShiftedPlayer => player.shift !== null);

function RolesList({ players }: { players: ShiftedPlayer[] }) {
  return (
    <ul className="ins-points">
      {players.map((player) => (
        <li key={player.name}>
          <strong>{player.name}</strong>{" "}
          {player.position && (
            <span className="ins-chart-note">
              (<T k={`tac.pos.${player.position}`} />)
            </span>
          )}{" "}
          <T k={`tac.shift.${player.shift}`} />
        </li>
      ))}
    </ul>
  );
}

function LinksList({ shape, photos }: { shape: Shape; photos: Map<string, string> }) {
  return (
    <ol className="ins-links">
      {shape.links.slice(0, 8).map((link) => (
        <li key={`${link.a}|${link.b}`}>
          <span className="ins-link-names">
            <Face name={link.a} photo={photos.get(link.a) ?? null} size={32} />
            <span>{link.a}</span>
            <svg viewBox="0 0 20 8" className="ins-link-icon" aria-hidden="true">
              <circle cx="3" cy="4" r="2.2" />
              <line x1="5" y1="4" x2="15" y2="4" />
              <circle cx="17" cy="4" r="2.2" />
            </svg>
            <Face name={link.b} photo={photos.get(link.b) ?? null} size={32} />
            <span>{link.b}</span>
          </span>
          <span className="ins-chart-note">
            <T k="tac.shape.perMatch" vars={{ count: link.perMatch }} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The opponent's shape in one sheet: their map, the roles that change, their formations. */
function ShapeBody({ id, shape }: { id: string; shape: Shape }) {
  const shifted = shiftedOf(shape);
  return (
    <div className="shape-layout">
      <figure className="ins-figure shape-figure">
        <ShapeMap players={shape.players} links={shape.links} labelledBy={`${id}-shape`} />
        <figcaption className="ins-legend shape-legend" id={`${id}-shape`}>
          <span className="shape-key-dot">
            <T k="tac.shape.keyDot" />
          </span>
          <span className="shape-key-slot">
            <T k="tac.shape.keySlot" />
          </span>
          <span className="shape-key-line">
            <T k="tac.shape.keyLine" />
          </span>
        </figcaption>
      </figure>
      <div>
        {shifted.length > 0 && (
          <div className="ins-block">
            <h4 className="ins-h3">
              <T k="tac.shape.rolesTitle" />
            </h4>
            <RolesList players={shifted} />
          </div>
        )}
        <Formations formations={shape.formations} title="tac.shape.formations" />
      </div>
    </div>
  );
}

function ShapePanel({ shape, photos, hasSheet }: { shape: Shape; photos: Map<string, string>; hasSheet: Set<string> }) {
  if (shape.matches === 0) {
    return (
      <div className="page-gutter">
        <p className="section-note">
          <T k="tac.shape.empty" />
        </p>
        <Formations formations={shape.formations} title="tac.shape.formations" />
      </div>
    );
  }
  const shifted = shiftedOf(shape);
  const topLink = shape.links[0];
  const formation = shape.formations[0];
  return (
    <div className="page-gutter">
      <p className="section-note ins-deck-note">
        <TextWithTeam k="tac.shape.note" opponent="Barça" as="team" vars={{ count: shape.matches }} /> <T k="tac.shape.tapHint" />
      </p>
      <div className="ins-shape-grid">
        <figure className="ins-figure ins-shape-main">
          <ShapeFaces players={shape.players} links={shape.links} photos={photos} side="barca" hasSheet={hasSheet} labelledBy="barca-shape" />
          <figcaption className="ins-legend shape-legend" id="barca-shape">
            <span className="shape-key-face">
              <T k="tac.shape.keyFace" />
            </span>
            <span className="shape-key-slot">
              <T k="tac.shape.keySlot" />
            </span>
            <span className="shape-key-line">
              <T k="tac.shape.keyLine" />
            </span>
          </figcaption>
        </figure>
        <Deck className="ins-deck-column">
          {shifted.length > 0 && (
            <Card
              id="barca-roles"
              title="tac.shape.rolesTitle"
              figure={String(shifted.length)}
              line={<T k="tac.card.roles" />}
              picture={<FaceStack names={shifted.slice(0, 4).map((player) => player.name)} photos={photos} />}
            >
              <RolesList players={shifted} />
            </Card>
          )}
          {topLink && (
            <Card
              id="barca-links"
              title="tac.shape.linksTitle"
              figure={String(topLink.perMatch)}
              line={<T k="tac.card.links" vars={{ a: topLink.a, b: topLink.b }} />}
              picture={<FaceStack names={[topLink.a, topLink.b]} photos={photos} />}
            >
              <LinksList shape={shape} photos={photos} />
            </Card>
          )}
          {formation && (
            <Card
              id="barca-formations"
              title="tac.shape.formations"
              figure={<span dir="ltr">{formation.formation}</span>}
              line={<T k="tac.card.formation" vars={{ count: formation.count, total: shape.formations.reduce((sum, f) => sum + f.count, 0) }} />}
              picture={<FormationPicture formation={formation.formation} />}
            >
              <Formations formations={shape.formations} title="tac.shape.formations" />
            </Card>
          )}
        </Deck>
      </div>
    </div>
  );
}

/* ---------- The coach ---------- */

function StateRow({ label, record }: { label: TextKey; record: Record3 }) {
  const total = Math.max(record.played, 1);
  const parts = [
    { key: "W", count: record.wins },
    { key: "D", count: record.draws },
    { key: "L", count: record.losses },
  ];
  const id = `state-${label}`;
  return (
    <div className="split">
      <p className="split-label">
        <T k={label} />
        <span className="split-record">
          <span>{record.wins}</span>-<span>{record.draws}</span>-<span>{record.losses}</span>
        </span>
      </p>
      {record.played === 0 ? (
        <p className="ins-chart-note">
          <T k="insights.state.never" />
        </p>
      ) : (
        <>
          <span id={id} className="sr-only">
            <T k="stats.recordAria" vars={{ wins: record.wins, draws: record.draws, losses: record.losses }} />
          </span>
          <div className="split-bar" role="img" aria-labelledby={id}>
            {parts.map(({ key, count }) => (
              <span key={key} data-part={key} style={{ flexGrow: count / total }}>
                {count > 0 && <span aria-hidden="true">{count}</span>}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Wins, draws and defeats as one small split bar, for a card's picture. */
function MiniSplit({ record }: { record: Record3 }) {
  return (
    <span className="ins-minisplit">
      {(
        [
          ["W", record.wins],
          ["D", record.draws],
          ["L", record.losses],
        ] as const
      ).map(([key, count]) => (count > 0 ? <span key={key} data-part={key} style={{ flexGrow: count }} /> : null))}
    </span>
  );
}

/** Minute 0 to 90 as a line, with a marker at `minute`. */
function MinuteLine({ minute }: { minute: number }) {
  const at = Math.min(Math.max(minute / 90, 0), 1) * 100;
  return (
    <span className="ins-minute-line" dir="ltr">
      <span className="ins-minute-half" />
      <span className="ins-minute-mark" style={{ left: `${at}%` }} />
      <span className="ins-minute-ends">
        <span>0′</span>
        <span>45′</span>
        <span>90′</span>
      </span>
    </span>
  );
}

function CoachPanel({
  coach,
  style,
  state,
  photos,
}: {
  coach: CoachProfile;
  style: TeamStyle;
  state: ReturnType<typeof buildGameState>;
  photos: Map<string, string>;
}) {
  const most = coach.mostStarted[0]?.starts ?? 1;
  const formation = coach.formations[0];
  const halves = style.halves;
  return (
    <div className="page-gutter">
      {coach.coach && (
        <p className="section-note ins-deck-note">
          <T k="tac.coach.name" vars={{ name: coach.coach, count: coach.matches }} />
        </p>
      )}
      <Deck>
        {formation && (
          <Card
            id="coach-system"
            title="tac.coach.system"
            figure={<span dir="ltr">{formation.formation}</span>}
            line={<T k="tac.card.formation" vars={{ count: formation.count, total: coach.matches }} />}
            picture={<FormationPicture formation={formation.formation} />}
          >
            <Note>
              <T k="tac.coach.systemNote" />
            </Note>
            <div className="ins-two">
              <Formations formations={coach.formations} title="tac.coach.ours" />
              <Formations formations={coach.opponentFormations} title="tac.coach.faced" />
            </div>
          </Card>
        )}

        <Card
          id="coach-rotation"
          title="tac.coach.rotation"
          figure={String(coach.distinctElevens)}
          line={<T k="tac.card.rotation" vars={{ count: coach.matches }} />}
          picture={<FaceStack names={coach.mostStarted.slice(0, 5).map((player) => player.name)} photos={photos} />}
        >
          <Note>
            <T k="tac.coach.rotationNote" />
          </Note>
          <Tiles>
            <Metric label="tac.m.elevens" hint="tac.m.elevensHint" value={String(coach.distinctElevens)} vars={{ count: coach.matches }} />
            <Metric label="tac.m.playersUsed" hint="tac.m.playersUsedHint" value={String(coach.playersUsed)} />
            <Metric label="tac.m.changes" hint="tac.m.changesHint" value={num(coach.changesPerMatch)} />
          </Tiles>
          <div className="ins-block">
            <h4 className="ins-h3">
              <T k="tac.coach.core" />
            </h4>
            <ul className="ins-formations ins-core">
              {coach.mostStarted.map((player) => (
                <li key={player.name}>
                  <span className="ins-formation-name ins-core-name">
                    <Face name={player.name} photo={photos.get(player.name) ?? null} size={28} />
                    {player.name}
                  </span>
                  <span className="ins-formation-bar" aria-hidden="true">
                    <span style={{ width: `${(player.starts / most) * 100}%` }} />
                  </span>
                  <span className="ins-formation-count">
                    <T k="tac.coach.starts" vars={{ count: player.starts, total: coach.matches }} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {coach.firstSubMinute !== null && (
          <Card
            id="coach-subs"
            title="tac.coach.subs"
            figure={`${coach.firstSubMinute}′`}
            line={<T k="tac.card.subs" />}
            picture={<MinuteLine minute={coach.firstSubMinute} />}
          >
            <Note>
              <T k="tac.coach.subsNote" />
            </Note>
            <Tiles>
              <Metric label="tac.m.firstSub" hint="tac.m.firstSubHint" value={`${coach.firstSubMinute}′`} />
              <Metric label="tac.m.htChanges" hint="tac.m.htChangesHint" value={pct(coach.halfTimeChanges)} />
              <Metric label="tac.m.subsUsed" hint="tac.m.subsUsedHint" value={num(coach.subsPerMatch)} />
              <Metric label="tac.m.doubles" hint="tac.m.doublesHint" value={pct(coach.multipleChanges)} />
              <Metric label="tac.m.bench" hint="tac.m.benchHint" value={`${coach.benchGoals} + ${coach.benchAssists}`} />
            </Tiles>
            <ul className="ins-points">
              {(["leading", "level", "trailing"] as const).map((key) =>
                coach.firstSubByState[key] === null ? null : (
                  <li key={key}>
                    <T k={`tac.coach.firstWhen.${key}`} vars={{ minute: coach.firstSubByState[key] ?? 0 }} />
                  </li>
                ),
              )}
              {coach.injuryChanges > 0 && (
                <li>
                  <T k="tac.coach.injuries" vars={{ count: coach.injuryChanges }} />
                </li>
              )}
            </ul>
            <SubstitutionTimeline timeline={coach.timeline} />
          </Card>
        )}

        {halves && (
          <Card
            id="coach-halves"
            title="tac.coach.adjust"
            figure={
              <>
                {two(halves.second.xg)} <span className="ins-card-figure-unit">xG</span>
              </>
            }
            line={<T k="tac.card.halves" vars={{ first: two(halves.first.xg) }} />}
            picture={
              <MiniBars
                values={[halves.first.xg, halves.second.xg]}
                mark={1}
                labels={[<T key="1" k="tac.card.firstHalf" />, <T key="2" k="tac.card.secondHalf" />]}
              />
            }
          >
            <Note>
              <T k="tac.coach.adjustNote" />
            </Note>
            <div className="halves-compare">
              {(["first", "second"] as const).map((key) => (
                <div key={key}>
                  <p className="ins-h3">
                    <T k={`tac.half.${key}`} />
                  </p>
                  <p className="ins-verdict-figure">{two(halves[key].xg)}</p>
                  <p className="ins-chart-note">
                    <T k="tac.half.detail" vars={{ possession: halves[key].possession }} />
                  </p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {state.known > 0 && (
          <Card
            id="coach-state"
            title="insights.state.title"
            figure={state.trailing.played > 0 ? String(state.pointsFromBehind) : undefined}
            line={
              state.trailing.played > 0 ? (
                <T k="tac.card.fromBehind" />
              ) : state.pointsDroppedFromAhead === 0 ? (
                <T k="insights.state.noneDropped" />
              ) : (
                <T k="insights.state.dropped" vars={{ points: state.pointsDroppedFromAhead }} />
              )
            }
            picture={
              <span className="ins-minisplits">
                {(["leading", "level", "trailing"] as const).map((key) => (
                  <span key={key} className="ins-minisplit-row">
                    <span className="ins-minisplit-label">
                      <T k={`tac.card.state.${key}`} />
                    </span>
                    <MiniSplit record={state[key]} />
                  </span>
                ))}
              </span>
            }
          >
            <Note>
              <T k="insights.state.note" vars={{ count: state.known }} />
            </Note>
            <StateRow label="insights.state.leading" record={state.leading} />
            <StateRow label="insights.state.level" record={state.level} />
            <StateRow label="insights.state.trailing" record={state.trailing} />
            <p className="ins-state-summary">
              {state.trailing.played > 0 && (
                <>
                  <T k="insights.state.fromBehind" vars={{ points: state.pointsFromBehind }} />{" "}
                </>
              )}
              {state.leading.played > 0 &&
                (state.pointsDroppedFromAhead === 0 ? (
                  <T k="insights.state.noneDropped" />
                ) : (
                  <T k="insights.state.dropped" vars={{ points: state.pointsDroppedFromAhead }} />
                ))}
            </p>
          </Card>
        )}
      </Deck>
    </div>
  );
}

/* ---------- The next opponent ---------- */

function HeadToHeadBlock({ h2h }: { h2h: NonNullable<ReturnType<typeof summariseHeadToHead>> }) {
  return (
    <>
      <Note>
        <T k="insights.h2h.note" vars={{ total: h2h.total, since: h2h.since }} />
      </Note>
      <div className="num-grid ins-h2h-tiles">
        {(
          [
            ["stats.wins", h2h.wins],
            ["stats.draws", h2h.draws],
            ["stats.defeats", h2h.losses],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="num-tile">
            <span className="num-tile-value">{value}</span>
            <span className="num-tile-label">
              <T k={label} />
            </span>
          </div>
        ))}
        <div className="num-tile">
          <span className="num-tile-value">
            <Score goalsFor={h2h.goalsFor} goalsAgainst={h2h.goalsAgainst} />
          </span>
          <span className="num-tile-label">
            <T k="insights.h2h.goals" />
          </span>
        </div>
      </div>
      <h4 className="ins-subheading">
        <T k="insights.h2h.recent" />
      </h4>
      <MeetingList meetings={h2h.latest} />
    </>
  );
}

const outcomeOf = (goalsFor: number, goalsAgainst: number) => (goalsFor > goalsAgainst ? "W" : goalsFor < goalsAgainst ? "L" : "D");

/* ---------- The page ---------- */

/** Runs per request, so the numbers are as fresh as the last hourly import. */
export async function InsightsPage() {
  await connection();
  const now = new Date();
  const { matches, table, reports, squad, crests, barca, next, headToHead, opponentMatches } = await getInsightsData(now);
  const momentum = buildMomentum(matches, reports);
  const style = buildStyle(barca);
  const shape = buildShape(barca);
  const players = buildPlayers(barca);
  const coach = buildCoach(barca);
  const state = buildGameState(matches);
  const points = buildTalkingPoints(matches, reports);
  const h2h = summariseHeadToHead(headToHead);

  // Pictures: squad photos for FotMob's player names, crests for FotMob's club names.
  const photos = matchPhotos(
    [...players.map((p) => p.name), ...shape.players.map((p) => p.name), ...shape.links.flatMap((l) => [l.a, l.b]), ...coach.mostStarted.map((p) => p.name)],
    squad,
  );
  const crestOf = crestFinder(crests);
  const hasSheet = new Set(players.map((player) => player.name));

  const opponentName = next?.opponent?.name ?? "";
  const scouting =
    opponentMatches.length > 0
      ? {
          style: buildStyle(opponentMatches),
          shape: buildShape(opponentMatches),
          players: buildPlayers(opponentMatches)
            .filter((player) => player.position !== "GK")
            .sort((a, b) => b.per90.xg + b.per90.xa - (a.per90.xg + a.per90.xa))
            .slice(0, 4),
          coach: buildCoach(opponentMatches),
        }
      : null;
  const noPhotos = new Map<string, string>();

  const recent: CrestResult[] = momentum.strip.map((match) => ({
    key: match.id,
    outcome: match.outcome,
    opponent: match.opponent?.name ?? "",
    logoUrl: match.opponent?.logoUrl ?? null,
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
  }));
  const theirForm: CrestResult[] = opponentMatches.map((match) => ({
    key: match.id,
    outcome: outcomeOf(match.goalsFor, match.goalsAgainst),
    opponent: match.opponent,
    logoUrl: crestOf(match.opponent),
    goalsFor: match.goalsFor,
    goalsAgainst: match.goalsAgainst,
  }));

  const empty = (
    <div className="page-gutter">
      <p className="section-note">
        <T k="insights.tactics.empty" />
      </p>
    </div>
  );

  const opponentPanel = (
    <div className="page-gutter">
      {next?.opponent && (
        <div className="ins-matchup">
          <span className="ins-matchup-crests" aria-hidden="true">
            <Crest url={BARCA_CREST_URL} size={44} />
            <span className="ins-matchup-vs">v</span>
            <Crest url={next.opponent.logoUrl} size={44} />
          </span>
          <div>
            <h3 className="ins-h2 ins-scout-title">
              <TextWithTeam k="insights.h2h.title" opponent={next.opponent.name} />
            </h3>
            <p className="ins-chart-note">
              <Kickoff date={next.kickoffAt} /> · <T k={next.isHome ? "insights.h2h.home" : "insights.h2h.away"} />
              {scouting?.coach.coach && (
                <>
                  {" · "}
                  <T k="tac.scout.coach" vars={{ name: scouting.coach.coach }} />
                </>
              )}
            </p>
          </div>
        </div>
      )}
      {!scouting && (
        <p className="section-note">
          <T k="tac.scout.empty" />
        </p>
      )}
      <Deck>
        {h2h && (
          <Card
            id="opp-h2h"
            title="tac.scout.h2h"
            figure={
              <span dir="ltr">
                {h2h.wins}–{h2h.draws}–{h2h.losses}
              </span>
            }
            line={<T k="tac.card.h2h" vars={{ total: h2h.total }} />}
            picture={<MiniSplit record={{ played: h2h.total, wins: h2h.wins, draws: h2h.draws, losses: h2h.losses }} />}
          >
            <HeadToHeadBlock h2h={h2h} />
          </Card>
        )}
        {scouting && theirForm.length > 0 && (
          <Card
            id="opp-form"
            title="tac.scout.form"
            titleVars={{ count: theirForm.length }}
            line={<T k="tac.scout.note" vars={{ count: opponentMatches.length }} />}
            picture={<FormCrests results={theirForm} compact />}
            wide
          >
            <ol className="ins-meetings ins-scout-results">
              {[...opponentMatches].reverse().map((m) => (
                <li key={m.id}>
                  <span className="ins-meeting-score">
                    <Score goalsFor={m.goalsFor} goalsAgainst={m.goalsAgainst} />
                  </span>
                  <span className="ins-scout-opponent">
                    <Crest url={crestOf(m.opponent)} size={22} />
                    <Team name={m.opponent} />
                  </span>
                  <span className="ins-meeting-meta" dir="ltr">
                    {m.report.formation ?? ""}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        )}
        {scouting && scouting.players.length > 0 && (
          <Card
            id="opp-danger"
            title="tac.scout.danger"
            line={scouting.players.map((player) => player.name).join(", ")}
            picture={<FaceStack names={scouting.players.map((player) => player.name)} photos={noPhotos} tone="opponent" />}
          >
            <Note>
              <T k="tac.scout.dangerNote" />
            </Note>
            <PlayerCardList players={scouting.players} photos={noPhotos} tone="opponent" />
          </Card>
        )}
        {scouting && scouting.shape.matches > 0 && (
          <Card
            id="opp-shape"
            title="tac.scout.shape"
            figure={scouting.shape.formations[0] ? <span dir="ltr">{scouting.shape.formations[0].formation}</span> : undefined}
            line={<TextWithTeam k="tac.card.theirShape" opponent={opponentName} as="team" />}
            picture={<ShapeMap players={scouting.shape.players} links={scouting.shape.links} label="" />}
          >
            <Note>
              <TextWithTeam k="tac.shape.note" opponent={opponentName} as="team" vars={{ count: scouting.shape.matches }} />
            </Note>
            <ShapeBody id="opponent" shape={scouting.shape} />
          </Card>
        )}
        {scouting && <StyleCards id="opp" style={scouting.style} shape={scouting.shape} />}
      </Deck>
    </div>
  );

  return (
    <div className="insights">
      <section aria-labelledby="insights-title" className="ins-hero">
        <Image src={STADIUM_PHOTO.src} alt="" fill priority sizes="100vw" className="ins-hero-photo" />
        <div className="page-gutter ins-hero-inner">
          <h1 id="insights-title" className="section-title ins-verdict" data-verdict={momentum.verdict}>
            <T k={`insights.verdict.${momentum.verdict}`} />
          </h1>
          <p className="ins-reason">
            <T k={reasonKey(momentum)} vars={{ ...reasonVars(momentum), min: FORM_MIN_MATCHES, window: FORM_WINDOW }} />
          </p>
          {recent.length > 0 && (
            <div className="ins-form">
              <FormCrests results={recent} />
              {momentum.run && (
                <span className="ins-run">
                  <T k={`insights.run.${momentum.run.kind}`} vars={{ count: momentum.run.length }} />
                </span>
              )}
            </div>
          )}
          <div className="ins-hero-foot">
            <TableLine table={getTableContext(table)} />
            {momentum.before && (
              <SheetButton target="sheet-compare" className="ins-hero-link">
                <T k="insights.compare.title" vars={{ window: FORM_WINDOW }} />
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 3 V13 M3 8 H13" />
                </svg>
              </SheetButton>
            )}
          </div>
        </div>
      </section>
      {momentum.before && (
        <Sheet id="sheet-compare" title={<T k="insights.compare.title" vars={{ window: FORM_WINDOW }} />}>
          <CompareTable momentum={momentum} />
        </Sheet>
      )}

      <InsightsTabs
        tabs={[
          {
            id: "style",
            label: "tac.tab.style",
            panel:
              barca.length > 0 ? (
                <div className="page-gutter">
                  <p className="section-note ins-deck-note">
                    <TextWithTeam k="tac.style.note" opponent="Barça" as="team" vars={{ count: style.matches }} /> <T k="tac.cards.hint" />
                  </p>
                  <Deck>
                    <StyleCards id="barca" style={style} shape={shape} matches={barca} points={points} />
                  </Deck>
                </div>
              ) : (
                empty
              ),
          },
          {
            id: "shape",
            label: "tac.tab.shape",
            panel: barca.length > 0 ? <ShapePanel shape={shape} photos={photos} hasSheet={hasSheet} /> : empty,
          },
          {
            id: "players",
            label: "tac.tab.players",
            panel:
              players.length > 0 ? (
                <div className="page-gutter">
                  <p className="section-note ins-deck-note">
                    <T k="tac.players.note" /> <T k="tac.players.tapHint" />
                  </p>
                  <PlayerTiles players={players} photos={photos} side="barca" filter />
                </div>
              ) : (
                empty
              ),
          },
          {
            id: "coach",
            label: "tac.tab.coach",
            panel: barca.length > 0 ? <CoachPanel coach={coach} style={style} state={state} photos={photos} /> : empty,
          },
          { id: "opponent", label: "tac.tab.opponent", panel: opponentPanel },
        ]}
      />

      {/* Player cards open from the Players tab and from faces on the pitch, so they live outside
          the tabs: a sheet inside a hidden tab could not be shown. */}
      <PlayerSheets players={players} photos={photos} side="barca" />

      <p className="page-gutter ins-source">
        <T k="insights.source" />
      </p>
    </div>
  );
}
