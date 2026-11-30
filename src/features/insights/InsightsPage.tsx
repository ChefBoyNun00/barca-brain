import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { FORM_MIN_MATCHES, FORM_WINDOW, GOAL_TIME_BUCKETS } from "@/config/match-stats";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import type { Record3 } from "../stats/season-stats";
import { GoalTimingChart, MomentumChart, SubstitutionTimeline, XgByMatchChart } from "./charts";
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
import { FormStrip, Kickoff, MeetingList, Score, Team, TextWithTeam } from "./Localized";
import { BlockMap, LanesMap, PressingPicture, ShapeMap, ShotLegend, ShotMap, TiltPicture } from "./pitch";
import { PlayerCards } from "./players";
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

function Section({ title, note, children }: { title: TextKey; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="ins-section">
      <h3 className="ins-h2">
        <T k={title} />
      </h3>
      {note && <p className="section-note">{note}</p>}
      {children}
    </section>
  );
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
    <details className="ins-table-toggle">
      <summary>
        <T k="insights.compare.title" vars={{ window: FORM_WINDOW }} />
      </summary>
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
    </details>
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

/* ---------- Team style ---------- */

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

function StylePanel({
  id,
  style,
  shape,
  name,
  matches,
  points,
}: {
  /** Prefix for the panel's element ids: the page shows this panel for Barça and for the opponent. */
  id: string;
  style: TeamStyle;
  shape: Shape;
  name: string;
  matches?: ReportedMatch[];
  points?: TalkingPoint[];
}) {
  const tone = (difference: number) => (Math.abs(difference) < 2 ? "even" : difference > 0 ? "over" : "under");
  const finishingDiff = style.finishing ? style.finishing.goals - style.finishing.xg : 0;
  const keepingDiff = style.keeping ? style.keeping.xg - style.keeping.conceded : 0;
  return (
    <div className="page-gutter">
      <p className="section-note">
        <TextWithTeam k="tac.style.note" opponent={name} as="team" vars={{ count: style.matches }} />
      </p>

      <Section title="tac.inPossession" note={<T k="tac.inPossession.note" />}>
        <div className="num-grid ins-tiles">
          <Metric label="tac.m.possession" hint="tac.m.possessionHint" value={pct(style.possession)} />
          <Metric label="tac.m.passes" hint="tac.m.passesHint" value={num(style.passes, 0)} vars={{ accuracy: style.passAccuracy ?? "–" }} />
          <Metric label="tac.m.buildUp" hint="tac.m.buildUpHint" value={pct(style.ownHalfShare)} />
          <Metric label="tac.m.direct" hint="tac.m.directHint" value={pct(style.longBallShare)} />
          <Metric label="tac.m.tilt" hint="tac.m.tiltHint" value={pct(style.fieldTilt)} />
          <Metric label="tac.m.boxTouches" hint="tac.m.boxTouchesHint" value={num(style.boxTouches, 0)} />
          <Metric label="tac.m.crosses" hint="tac.m.crossesHint" value={num(style.crosses)} />
        </div>
        <div className="ins-visuals">
          {style.fieldTilt !== null && (
            <Figure title="tac.tilt.title">
              <TiltPicture share={style.fieldTilt} label="tac.tilt.caption" />
            </Figure>
          )}
          {style.lanes && (
            <Figure id={`${id}-lanes`} title="tac.lanes.title" note={<T k="tac.lanes.note" />}>
              <LanesMap lanes={style.lanes} labelledBy={`${id}-lanes`} />
            </Figure>
          )}
        </div>
      </Section>

      <Section title="tac.outOfPossession" note={<T k="tac.outOfPossession.note" />}>
        <div className="num-grid ins-tiles">
          <Metric label="tac.m.ppda" hint="tac.m.ppdaHint" value={num(style.ppda)} />
          <Metric label="tac.m.oppAccuracy" hint="tac.m.oppAccuracyHint" value={pct(style.opponentPassAccuracy)} />
          <Metric label="tac.m.ballWins" hint="tac.m.ballWinsHint" value={num(style.ballWins)} />
          <Metric label="tac.m.recoveries" hint="tac.m.recoveriesHint" value={num(style.recoveries, 0)} />
          <Metric label="tac.m.offsides" hint="tac.m.offsidesHint" value={num(style.offsidesWon)} />
          <Metric label="tac.m.lineHeight" hint="tac.m.lineHeightHint" value={shape.lineHeight === null ? null : `${shape.lineHeight} m`} />
        </div>
        <div className="ins-visuals">
          {style.ppda !== null && (
            <Figure title="tac.ppda.title">
              <PressingPicture ppda={style.ppda} label="tac.ppda.caption" />
            </Figure>
          )}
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
      </Section>

      <Section title="tac.chances" note={<T k="tac.chances.note" />}>
        <div className="num-grid ins-tiles">
          <Metric label="tac.m.xgFor" hint="tac.m.xgForHint" value={num(style.xgFor, 2)} />
          <Metric label="tac.m.xgAgainst" hint="tac.m.xgAgainstHint" value={num(style.xgAgainst, 2)} />
          <Metric label="tac.m.shots" hint="tac.m.shotsHint" value={num(style.shots)} vars={{ against: num(style.shotsAgainst) ?? "–" }} />
          <Metric label="tac.m.quality" hint="tac.m.qualityHint" value={num(style.attack?.xgPerShot ?? null, 2)} />
          <Metric label="tac.m.inBox" hint="tac.m.inBoxHint" value={pct(style.attack?.insideBox ?? null)} />
          <Metric label="tac.m.bigChances" hint="tac.m.bigChancesHint" value={num(style.bigChances)} vars={{ against: num(style.bigChancesAgainst) ?? "–" }} />
        </div>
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
        <div className="ins-verdicts">
          {style.finishing && (
            <XgVerdict
              kind="finishing"
              figure={finishingDiff}
              body={<T k="tac.finishing.body" vars={{ goals: style.finishing.goals, xg: one(style.finishing.xg) }} />}
              tone={<T k={`tac.finishing.${tone(finishingDiff)}`} vars={{ diff: one(Math.abs(finishingDiff)) }} />}
            />
          )}
          {style.keeping && (
            <XgVerdict
              kind="keeping"
              figure={keepingDiff}
              body={<T k="tac.keeping.body" vars={{ conceded: style.keeping.conceded, xg: one(style.keeping.xg) }} />}
              tone={<T k={`tac.keeping.${tone(keepingDiff)}`} vars={{ diff: one(Math.abs(keepingDiff)) }} />}
            />
          )}
        </div>
        {matches && <XgByMatchChart matches={matches} />}
      </Section>

      <Section title="tac.phases" note={<T k="tac.phases.note" />}>
        <div className="ins-two">
          {style.momentum && <MomentumChart momentum={style.momentum} buckets={GOAL_TIME_BUCKETS} />}
          {style.goalTiming && <GoalTimingChart timing={style.goalTiming} matches={style.matches} />}
        </div>
      </Section>

      {points && points.length > 0 && (
        <Section title="insights.points.title">
          <ul className="ins-points">
            {points.map((point) => (
              <li key={point.kind}>
                <Point point={point} />
              </li>
            ))}
          </ul>
        </Section>
      )}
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

function ShapeBody({ id, shape, links }: { id: string; shape: Shape; links: boolean }) {
  const shifted = shape.players.filter(
    (player): player is typeof player & { shift: NonNullable<typeof player.shift> } => player.shift !== null,
  );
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
            <ul className="ins-points">
              {shifted.map((player) => (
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
          </div>
        )}
        {links && shape.links.length > 0 && (
          <div className="ins-block">
            <h4 className="ins-h3">
              <T k="tac.shape.linksTitle" />
            </h4>
            <ol className="ins-links">
              {shape.links.slice(0, 6).map((link) => (
                <li key={`${link.a}|${link.b}`}>
                  <span className="ins-link-names">
                    <span>{link.a}</span>
                    <svg viewBox="0 0 20 8" className="ins-link-icon" aria-hidden="true">
                      <circle cx="3" cy="4" r="2.2" />
                      <line x1="5" y1="4" x2="15" y2="4" />
                      <circle cx="17" cy="4" r="2.2" />
                    </svg>
                    <span>{link.b}</span>
                  </span>
                  <span className="ins-chart-note">
                    <T k="tac.shape.perMatch" vars={{ count: link.perMatch }} />
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <Formations formations={shape.formations} title="tac.shape.formations" />
      </div>
    </div>
  );
}

function ShapePanel({ shape, name }: { shape: Shape; name: string }) {
  return (
    <div className="page-gutter">
      <p className="section-note">
        {shape.matches === 0 ? (
          <T k="tac.shape.empty" />
        ) : (
          <TextWithTeam k="tac.shape.note" opponent={name} as="team" vars={{ count: shape.matches }} />
        )}
      </p>
      {shape.matches === 0 ? (
        <Formations formations={shape.formations} title="tac.shape.formations" />
      ) : (
        <ShapeBody id="barca" shape={shape} links />
      )}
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

function CoachPanel({ coach, style, state }: { coach: CoachProfile; style: TeamStyle; state: ReturnType<typeof buildGameState> }) {
  const most = coach.mostStarted[0]?.starts ?? 1;
  return (
    <div className="page-gutter">
      {coach.coach && (
        <p className="ins-coach-name">
          <T k="tac.coach.name" vars={{ name: coach.coach, count: coach.matches }} />
        </p>
      )}

      <Section title="tac.coach.system" note={<T k="tac.coach.systemNote" />}>
        <div className="ins-two">
          <Formations formations={coach.formations} title="tac.coach.ours" />
          <Formations formations={coach.opponentFormations} title="tac.coach.faced" />
        </div>
      </Section>

      <Section title="tac.coach.rotation" note={<T k="tac.coach.rotationNote" />}>
        <div className="num-grid ins-tiles">
          <Metric label="tac.m.elevens" hint="tac.m.elevensHint" value={String(coach.distinctElevens)} vars={{ count: coach.matches }} />
          <Metric label="tac.m.playersUsed" hint="tac.m.playersUsedHint" value={String(coach.playersUsed)} />
          <Metric label="tac.m.changes" hint="tac.m.changesHint" value={num(coach.changesPerMatch)} />
        </div>
        <div className="ins-block">
          <h4 className="ins-h3">
            <T k="tac.coach.core" />
          </h4>
          <ul className="ins-formations ins-core">
            {coach.mostStarted.map((player) => (
              <li key={player.name}>
                <span className="ins-formation-name">{player.name}</span>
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
      </Section>

      <Section title="tac.coach.subs" note={<T k="tac.coach.subsNote" />}>
        <div className="num-grid ins-tiles">
          <Metric label="tac.m.firstSub" hint="tac.m.firstSubHint" value={coach.firstSubMinute === null ? null : `${coach.firstSubMinute}′`} />
          <Metric label="tac.m.htChanges" hint="tac.m.htChangesHint" value={pct(coach.halfTimeChanges)} />
          <Metric label="tac.m.subsUsed" hint="tac.m.subsUsedHint" value={num(coach.subsPerMatch)} />
          <Metric label="tac.m.doubles" hint="tac.m.doublesHint" value={pct(coach.multipleChanges)} />
          <Metric label="tac.m.bench" hint="tac.m.benchHint" value={`${coach.benchGoals} + ${coach.benchAssists}`} />
        </div>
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
      </Section>

      <Section title="tac.coach.adjust" note={<T k="tac.coach.adjustNote" />}>
        {style.halves && (
          <div className="halves-compare">
            {(["first", "second"] as const).map((key) => (
              <div key={key}>
                <p className="ins-h3">
                  <T k={`tac.half.${key}`} />
                </p>
                <p className="ins-verdict-figure">{two(style.halves?.[key].xg ?? 0)}</p>
                <p className="ins-chart-note">
                  <T k="tac.half.detail" vars={{ possession: style.halves?.[key].possession ?? 0 }} />
                </p>
              </div>
            ))}
          </div>
        )}
        {state.known > 0 && (
          <div className="ins-block">
            <h4 className="ins-h3">
              <T k="insights.state.title" />
            </h4>
            <p className="ins-chart-note">
              <T k="insights.state.note" vars={{ count: state.known }} />
            </p>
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
          </div>
        )}
      </Section>
    </div>
  );
}

/* ---------- The next opponent ---------- */

function HeadToHeadBlock({ h2h }: { h2h: NonNullable<ReturnType<typeof summariseHeadToHead>> }) {
  return (
    <Section title="tac.scout.h2h" note={<T k="insights.h2h.note" vars={{ total: h2h.total, since: h2h.since }} />}>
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
    </Section>
  );
}

/* ---------- The page ---------- */

/** Runs per request, so the numbers are as fresh as the last hourly import. */
export async function InsightsPage() {
  await connection();
  const now = new Date();
  const { matches, table, reports, barca, next, headToHead, opponentMatches } = await getInsightsData(now);
  const momentum = buildMomentum(matches, reports);
  const style = buildStyle(barca);
  const shape = buildShape(barca);
  const players = buildPlayers(barca);
  const coach = buildCoach(barca);
  const state = buildGameState(matches);
  const points = buildTalkingPoints(matches, reports);
  const h2h = summariseHeadToHead(headToHead);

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

  const empty = (
    <div className="page-gutter">
      <p className="section-note">
        <T k="insights.tactics.empty" />
      </p>
    </div>
  );

  const opponentPanel = (
    <div>
      {next?.opponent && (
        <div className="page-gutter">
          <h3 className="ins-h2 ins-scout-title">
            <TextWithTeam k="insights.h2h.title" opponent={next.opponent.name} />
          </h3>
          <p className="ins-chart-note">
            <Kickoff date={next.kickoffAt} /> · <T k={next.isHome ? "insights.h2h.home" : "insights.h2h.away"} />
          </p>
          {scouting && (
            <>
              <p className="section-note">
                <T k="tac.scout.note" vars={{ count: opponentMatches.length }} />
                {scouting.coach.coach && (
                  <>
                    {" "}
                    <T k="tac.scout.coach" vars={{ name: scouting.coach.coach }} />
                  </>
                )}
              </p>
              <ol className="ins-meetings ins-scout-results">
                {[...opponentMatches].reverse().map((m) => (
                  <li key={m.id}>
                    <span className="ins-meeting-score">
                      <Score goalsFor={m.goalsFor} goalsAgainst={m.goalsAgainst} />
                    </span>
                    <span>
                      <Team name={m.opponent} />
                    </span>
                    <span className="ins-meeting-meta" dir="ltr">
                      {m.report.formation ?? ""}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
      {h2h && (
        <div className="page-gutter">
          <HeadToHeadBlock h2h={h2h} />
        </div>
      )}
      {scouting ? (
        <>
          <div className="page-gutter">
            <Section title="tac.scout.danger" note={<T k="tac.scout.dangerNote" />}>
              <PlayerCards players={scouting.players} />
            </Section>
            {scouting.shape.matches > 0 && (
              <Section
                title="tac.scout.shape"
                note={<TextWithTeam k="tac.shape.note" opponent={opponentName} as="team" vars={{ count: scouting.shape.matches }} />}
              >
                <ShapeBody id="opponent" shape={scouting.shape} links={false} />
              </Section>
            )}
          </div>
          <StylePanel id="opponent" style={scouting.style} shape={scouting.shape} name={opponentName} />
        </>
      ) : (
        <div className="page-gutter">
          <p className="section-note">
            <T k="tac.scout.empty" />
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="insights">
      <section aria-labelledby="insights-title" className="page-gutter section ins-hero">
        <h1 id="insights-title" className="section-title ins-verdict" data-verdict={momentum.verdict}>
          <T k={`insights.verdict.${momentum.verdict}`} />
        </h1>
        <p className="section-note ins-reason">
          <T k={reasonKey(momentum)} vars={{ ...reasonVars(momentum), min: FORM_MIN_MATCHES, window: FORM_WINDOW }} />
        </p>
        {momentum.strip.length > 0 && (
          <div className="ins-form">
            <FormStrip outcomes={momentum.strip.map((match) => match.outcome)} />
            {momentum.run && (
              <span className="ins-run">
                <T k={`insights.run.${momentum.run.kind}`} vars={{ count: momentum.run.length }} />
              </span>
            )}
          </div>
        )}
        <TableLine table={getTableContext(table)} />
        <CompareTable momentum={momentum} />
      </section>

      <InsightsTabs
        tabs={[
          {
            id: "style",
            label: "tac.tab.style",
            panel: barca.length > 0 ? <StylePanel id="barca" style={style} shape={shape} name="Barça" matches={barca} points={points} /> : empty,
          },
          { id: "shape", label: "tac.tab.shape", panel: barca.length > 0 ? <ShapePanel shape={shape} name="Barça" /> : empty },
          {
            id: "players",
            label: "tac.tab.players",
            panel:
              players.length > 0 ? (
                <div className="page-gutter">
                  <p className="section-note">
                    <T k="tac.players.note" />
                  </p>
                  <PlayerCards players={players} filter />
                </div>
              ) : (
                empty
              ),
          },
          {
            id: "coach",
            label: "tac.tab.coach",
            panel: barca.length > 0 ? <CoachPanel coach={coach} style={style} state={state} /> : empty,
          },
          { id: "opponent", label: "tac.tab.opponent", panel: opponentPanel },
        ]}
      />

      <p className="page-gutter ins-source">
        <T k="insights.source" />
      </p>
    </div>
  );
}
