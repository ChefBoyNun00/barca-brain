import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { FORM_MIN_MATCHES, FORM_WINDOW } from "@/config/match-stats";
import { BARCA_CREST_URL } from "@/config/display";
import { STADIUM_PHOTO } from "@/config/photos";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import type { Record3 } from "../stats/season-stats";
import { SubstitutionTimeline, XgByMatchChart } from "./charts";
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
import { FormCrests, Kickoff, MeetingList, OutcomeLetter, Score, Team, TextWithTeam, type CrestResult } from "./Localized";
import {
  CompareRows,
  FocusPanel,
  FocusProvider,
  FoldingPanel,
  ShapeExplorer,
  ShotExplorer,
  type CompareRow,
  type CompareSet,
  type ShapeFace,
} from "./MatchCentre";
import { BlockMap, FormationPicture, LanesMap, pitchPercent, shortNames, ShapeMap, spreadPlayers } from "./pitch";
import { BOARDS, Leaderboard, PlayerCardList, playerProfiles } from "./players";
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

/* ---------- Building blocks ---------- */

/** A titled panel: the match centre's one container. `aside` sits right of the title (a control, a link). */
function Panel({
  title,
  titleVars,
  note,
  aside,
  children,
  className,
  fold = false,
}: {
  title: TextKey;
  titleVars?: Record<string, string | number>;
  note?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** A secondary panel: folded to its title on phones until tapped. */
  fold?: boolean;
}) {
  const head = (
    <>
      <header className="mc-panel-head">
        <h3 className="mc-panel-title">
          <T k={title} vars={titleVars} />
        </h3>
        {aside}
      </header>
      {note && <p className="mc-panel-note">{note}</p>}
    </>
  );
  if (fold) {
    return (
      <FoldingPanel head={<div>{head}</div>} className={className}>
        {children}
      </FoldingPanel>
    );
  }
  return (
    <section className={`mc-panel ${className ?? ""}`}>
      {head}
      {children}
    </section>
  );
}

/** Main column and side rail. On phones the rail follows the main column. */
function Layout({ main, rail }: { main: ReactNode; rail: ReactNode }) {
  return (
    <div className="page-gutter mc-layout">
      <div className="mc-main">{main}</div>
      <aside className="mc-rail">{rail}</aside>
    </div>
  );
}

/** Label on the left, figure on the right: Sofascore's plain stat list. */
function StatList({ rows }: { rows: { key: TextKey; hint?: TextKey; value: string | null; vars?: Record<string, string | number> }[] }) {
  return (
    <dl className="mc-stats">
      {rows
        .filter((row) => row.value !== null)
        .map((row) => (
          <div key={row.key}>
            <dt>
              <T k={row.key} />
              {row.hint && (
                <span className="mc-stat-hint">
                  <T k={row.hint} vars={row.vars} />
                </span>
              )}
            </dt>
            <dd>{row.value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Barça's side of a comparison: crest and name. */
function Side({ crest, name }: { crest: string | null; name: ReactNode }) {
  return (
    <>
      <Crest url={crest} size={24} />
      <span>{name}</span>
    </>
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

/** The rows comparing a team with the sides it faced, per match. */
function styleRows(style: TeamStyle): CompareRow[] {
  const rest = (share: number | null) => (share === null ? null : 100 - share);
  return [
    { key: "tac.m.possession", us: style.possession, them: rest(style.possession), places: 0, suffix: "%", split: true },
    { key: "tac.m.tilt", hint: "tac.m.tiltHint", us: style.fieldTilt, them: rest(style.fieldTilt), places: 0, suffix: "%", split: true },
    { key: "mc.row.xg", hint: "tac.m.xgForHint", us: style.xgFor, them: style.xgAgainst, places: 2 },
    { key: "tac.m.shots", us: style.shots, them: style.shotsAgainst, places: 1 },
    { key: "tac.m.bigChances", hint: "mc.hint.bigChances", us: style.bigChances, them: style.bigChancesAgainst, places: 1 },
    { key: "tac.p.passAccuracy", us: style.passAccuracy, them: style.opponentPassAccuracy, places: 0, suffix: "%" },
  ];
}

const SITUATIONS: SituationKey[] = ["open-play", "fast-break", "set-piece", "penalty"];

function ChanceMixBars({ attack, defence }: { attack: ChanceMix | null; defence: ChanceMix | null }) {
  const rows = [
    { key: "tac.mix.attack" as const, mix: attack },
    { key: "tac.mix.defence" as const, mix: defence },
  ].filter((row): row is { key: "tac.mix.attack" | "tac.mix.defence"; mix: ChanceMix } => row.mix !== null);
  if (rows.length === 0) return null;
  return (
    <div className="mc-mix">
      <h4 className="mc-subhead">
        <T k="tac.mix.title" />
      </h4>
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
                {row.mix.bySituation[situation] >= 9 && <span>{row.mix.bySituation[situation]}%</span>}
              </span>
            ))}
          </div>
        </div>
      ))}
      <p className="ins-legend">
        {SITUATIONS.map((situation) => (
          <span key={situation} className="mix-key" data-situation={situation}>
            <T k={`tac.situation.${situation}`} />
          </span>
        ))}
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

/** One-sentence findings, each led by the crest of the club it is about. */
function InsightList({ items }: { items: { key: string; crest: string | null; text: ReactNode }[] }) {
  return (
    <ul className="mc-insights">
      {items.map((item) => (
        <li key={item.key}>
          <span className="mc-insight-mark" aria-hidden="true">
            <Crest url={item.crest} size={20} />
          </span>
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

function styleInsights(style: TeamStyle, points: TalkingPoint[], crest: string | null) {
  const items: { key: string; crest: string | null; text: ReactNode }[] = points.map((point) => ({
    key: point.kind,
    crest,
    text: <Point point={point} />,
  }));
  if (style.finishing) {
    const diff = style.finishing.goals - style.finishing.xg;
    items.push({
      key: "finishing",
      crest,
      text: (
        <>
          <T k="tac.finishing.body" vars={{ goals: style.finishing.goals, xg: one(style.finishing.xg) }} />{" "}
          <T k={`tac.finishing.${tone(diff)}`} vars={{ diff: one(Math.abs(diff)) }} />
        </>
      ),
    });
  }
  if (style.keeping) {
    const diff = style.keeping.xg - style.keeping.conceded;
    items.push({
      key: "keeping",
      crest,
      text: (
        <>
          <T k="tac.keeping.body" vars={{ conceded: style.keeping.conceded, xg: one(style.keeping.xg) }} />{" "}
          <T k={`tac.keeping.${tone(diff)}`} vars={{ diff: one(Math.abs(diff)) }} />
        </>
      ),
    });
  }
  return items;
}

/** Goals scored and conceded in each 15-minute spell, as two bars per row. */
function GoalSpells({ timing }: { timing: NonNullable<TeamStyle["goalTiming"]> }) {
  const most = Math.max(...timing.flatMap((spell) => [spell.scored, spell.conceded]), 1);
  return (
    <>
      <p className="ins-legend mc-spell-legend">
        <span data-series="for">
          <T k="tac.timing.scored" />
        </span>
        <span data-series="against">
          <T k="tac.timing.conceded" />
        </span>
      </p>
      <ul className="mc-spells">
        {timing.map((spell) => (
          <li key={spell.from}>
            <span className="mc-spell-time" dir="ltr">
              {spell.from}–{spell.to}′
            </span>
            <span className="mc-spell-bars">
              <span data-series="for" style={{ "--w": `${(spell.scored / most) * 100}%` } as CSSProperties}>
                <span className="mc-spell-value">{spell.scored}</span>
              </span>
              <span data-series="against" style={{ "--w": `${(spell.conceded / most) * 100}%` } as CSSProperties}>
                <span className="mc-spell-value">{spell.conceded}</span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function StyleTab({
  style,
  recent,
  shape,
  matches,
  points,
}: {
  style: TeamStyle;
  recent: TeamStyle;
  shape: Shape;
  matches: ReportedMatch[];
  points: TalkingPoint[];
}) {
  const sets: CompareSet[] = [
    { id: "season", label: "mc.compare.season", rows: styleRows(style) },
    ...(recent.matches >= FORM_WINDOW ? [{ id: "recent", label: "mc.compare.recent" as const, rows: styleRows(recent) }] : []),
  ];
  const lanes = style.lanes;
  return (
    <Layout
      main={
        <>
          <Panel title="mc.compare.title" note={<TextWithTeam k="tac.style.note" opponent="Barça" as="team" vars={{ count: style.matches }} />}>
            <CompareRows
              sets={sets}
              us={<Side crest={BARCA_CREST_URL} name="Barça" />}
              them={<Side crest={null} name={<T k="mc.compare.opponents" />} />}
            />
          </Panel>

          {(style.shotsFor.length > 0 || style.shotsAgainstList.length > 0) && (
            <Panel title="mc.shots.title" note={<T k="tac.shots.size" />}>
              <ShotExplorer
                sets={[
                  ...(recent.matches >= FORM_WINDOW
                    ? [{ id: "recent", label: "mc.compare.recent" as const, shotsFor: recent.shotsFor, shotsAgainst: recent.shotsAgainstList }]
                    : []),
                  { id: "season", label: "mc.compare.season", shotsFor: style.shotsFor, shotsAgainst: style.shotsAgainstList },
                ]}
              />
            </Panel>
          )}

          <Panel fold title="tac.inPossession" note={<T k="tac.inPossession.note" />}>
            <div className="mc-split-body">
              {lanes && (
                <figure className="mc-figure" id="barca-lanes">
                  <figcaption className="mc-subhead">
                    <T k="tac.lanes.title" />
                  </figcaption>
                  <LanesMap lanes={lanes} labelledBy="barca-lanes" />
                </figure>
              )}
              <div>
                <StatList
                  rows={[
                    { key: "tac.m.passes", hint: "tac.m.passesHint", vars: { accuracy: style.passAccuracy ?? "–" }, value: style.passes === null ? null : String(Math.round(style.passes)) },
                    { key: "tac.m.buildUp", hint: "tac.m.buildUpHint", value: style.ownHalfShare === null ? null : `${style.ownHalfShare}%` },
                    { key: "tac.m.direct", hint: "tac.m.directHint", value: style.longBallShare === null ? null : `${style.longBallShare}%` },
                    { key: "tac.m.boxTouches", hint: "tac.m.boxTouchesHint", value: style.boxTouches === null ? null : String(Math.round(style.boxTouches)) },
                    { key: "tac.m.crosses", hint: "tac.m.crossesHint", value: style.crosses === null ? null : one(style.crosses) },
                  ]}
                />
                <ChanceMixBars attack={style.attack} defence={style.defence} />
              </div>
            </div>
          </Panel>

          <Panel fold title="tac.outOfPossession" note={<T k="tac.outOfPossession.note" />}>
            <div className="mc-split-body">
              {shape.lineHeight !== null && shape.length !== null && (
                <figure className="mc-figure" id="barca-block">
                  <figcaption className="mc-subhead">
                    <T k="tac.block.title" />
                  </figcaption>
                  <BlockMap lineHeight={shape.lineHeight} length={shape.length} labelledBy="barca-block" />
                </figure>
              )}
              <StatList
                rows={[
                  { key: "tac.m.ppda", hint: "tac.m.ppdaHint", value: style.ppda === null ? null : one(style.ppda) },
                  { key: "tac.m.ballWins", hint: "tac.m.ballWinsHint", value: style.ballWins === null ? null : one(style.ballWins) },
                  { key: "tac.m.recoveries", hint: "tac.m.recoveriesHint", value: style.recoveries === null ? null : String(Math.round(style.recoveries)) },
                  { key: "tac.m.offsides", hint: "tac.m.offsidesHint", value: style.offsidesWon === null ? null : one(style.offsidesWon) },
                  { key: "tac.m.lineHeight", hint: "tac.m.lineHeightHint", value: shape.lineHeight === null ? null : `${shape.lineHeight} m` },
                ]}
              />
            </div>
          </Panel>

          <Panel fold title="tac.xgByMatch.title" className="mc-panel-chart">
            <XgByMatchChart matches={matches} />
          </Panel>
        </>
      }
      rail={
        <>
          <Panel title="mc.insights">
            <InsightList items={styleInsights(style, points, BARCA_CREST_URL)} />
          </Panel>
          {style.goalTiming && (
            <Panel fold title="tac.timing.title" note={<T k="tac.timing.note" vars={{ count: style.matches }} />}>
              <GoalSpells timing={style.goalTiming} />
            </Panel>
          )}
        </>
      }
    />
  );
}

/* ---------- Shape ---------- */

function Formations({ formations }: { formations: { formation: string; count: number }[] }) {
  if (formations.length === 0) return null;
  const most = formations[0]?.count ?? 1;
  return (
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
  );
}

/** A formation drawn small beside its list of uses. */
function SystemBlock({ formations }: { formations: { formation: string; count: number }[] }) {
  const top = formations[0];
  if (!top) return null;
  return (
    <div className="mc-system">
      <div className="mc-system-picture" aria-hidden="true">
        <FormationPicture formation={top.formation} />
      </div>
      <div>
        <p className="mc-big" dir="ltr">
          {top.formation}
        </p>
        <Formations formations={formations} />
      </div>
    </div>
  );
}

function ShapeTab({ shape, photos, profiles }: { shape: Shape; photos: Map<string, string>; profiles: string[] }) {
  if (shape.matches === 0) {
    return (
      <Layout
        main={
          <Panel title="tac.tab.shape" note={<T k="tac.shape.empty" />}>
            <Formations formations={shape.formations} />
          </Panel>
        }
        rail={null}
      />
    );
  }
  const spread = spreadPlayers(shape.players);
  const names = shortNames(shape.players.map((player) => player.name));
  const faces: ShapeFace[] = spread.map((player) => ({
    name: player.name,
    short: names.get(player.name) ?? player.name,
    ...pitchPercent(player.average),
    photo: photos.get(player.name) ?? null,
    position: player.position ? (`tac.pos.${player.position}` as const) : null,
    shift: player.shift ? (`tac.shift.${player.shift}` as const) : null,
  }));
  const shifted = shape.players.filter((player) => player.shift !== null);
  const short = (name: string) => names.get(name) ?? name;
  return (
    <Layout
      main={
        <Panel
          title="mc.shape.title"
          note={
            <>
              <TextWithTeam k="tac.shape.note" opponent="Barça" as="team" vars={{ count: shape.matches }} /> <T k="tac.shape.keyLine" />.
            </>
          }
        >
          <ShapeExplorer
            pitch={<ShapeMap players={spread} links={shape.links} labelledBy="barca-shape-title" bare />}
            faces={faces}
            links={shape.links}
            profiles={profiles}
          />
        </Panel>
      }
      rail={
        <>
          <Panel title="tac.shape.formations">
            <SystemBlock formations={shape.formations} />
          </Panel>
          {shifted.length > 0 && (
            <Panel title="tac.shape.rolesTitle">
              <ul className="mc-insights">
                {shifted.map((player) => (
                  <li key={player.name}>
                    <Face name={player.name} photo={photos.get(player.name) ?? null} size={28} />
                    <span>
                      <strong>{player.name}</strong> {player.shift && <T k={`tac.shift.${player.shift}`} />}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {shape.links.length > 0 && (
            <Panel fold title="tac.shape.linksTitle" note={<T k="mc.shape.perMatch" />}>
              <ol className="mc-list">
                {shape.links.slice(0, 6).map((link) => (
                  <li key={`${link.a}|${link.b}`} className="mc-list-row mc-link-row">
                    <span className="mc-pair">
                      <Face name={link.a} photo={photos.get(link.a) ?? null} size={28} />
                      <Face name={link.b} photo={photos.get(link.b) ?? null} size={28} />
                    </span>
                    <span className="mc-list-name">
                      {short(link.a)} – {short(link.b)}
                    </span>
                    <span className="mc-pill">{link.perMatch}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </>
      }
    />
  );
}

/* ---------- Players ---------- */

function PlayersTab({
  players,
  photos,
  profiles,
  lead,
}: {
  players: ReturnType<typeof buildPlayers>;
  photos: Map<string, string>;
  profiles: { name: string; node: ReactNode }[];
  lead: string;
}) {
  return (
    <Layout
      main={
        <Panel title="mc.players.title" note={<T k="mc.players.note" />}>
          <div className="mc-boards">
            {BOARDS.map((board) => (
              <Leaderboard key={board.key} board={board} players={players} photos={photos} />
            ))}
          </div>
        </Panel>
      }
      rail={
        <Panel title="mc.players.profile" className="mc-sticky">
          <FocusPanel profiles={profiles} fallback={lead} />
        </Panel>
      }
    />
  );
}

/* ---------- Coach ---------- */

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

function CoachTab({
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
  const halves = style.halves;
  return (
    <Layout
      main={
        <>
          <Panel
            title="tac.coach.rotation"
            note={coach.coach ? <T k="tac.coach.name" vars={{ name: coach.coach, count: coach.matches }} /> : <T k="tac.coach.rotationNote" />}
          >
            <StatList
              rows={[
                { key: "tac.m.elevens", hint: "tac.m.elevensHint", vars: { count: coach.matches }, value: String(coach.distinctElevens) },
                { key: "tac.m.playersUsed", hint: "tac.m.playersUsedHint", value: String(coach.playersUsed) },
                { key: "tac.m.changes", hint: "tac.m.changesHint", value: coach.changesPerMatch === null ? null : one(coach.changesPerMatch) },
              ]}
            />
            <h4 className="mc-subhead">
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
          </Panel>

          <Panel fold title="tac.coach.subs" note={<T k="tac.coach.subsNote" />}>
            <StatList
              rows={[
                { key: "tac.m.firstSub", hint: "tac.m.firstSubHint", value: coach.firstSubMinute === null ? null : `${coach.firstSubMinute}′` },
                { key: "tac.m.htChanges", hint: "tac.m.htChangesHint", value: coach.halfTimeChanges === null ? null : `${coach.halfTimeChanges}%` },
                { key: "tac.m.subsUsed", hint: "tac.m.subsUsedHint", value: coach.subsPerMatch === null ? null : one(coach.subsPerMatch) },
                { key: "tac.m.doubles", hint: "tac.m.doublesHint", value: coach.multipleChanges === null ? null : `${coach.multipleChanges}%` },
                { key: "tac.m.bench", hint: "tac.m.benchHint", value: `${coach.benchGoals} + ${coach.benchAssists}` },
              ]}
            />
            <SubstitutionTimeline timeline={coach.timeline} />
          </Panel>
        </>
      }
      rail={
        <>
          <Panel title="tac.coach.system" note={<T k="tac.coach.systemNote" />}>
            <SystemBlock formations={coach.formations} />
            {coach.opponentFormations.length > 0 && (
              <>
                <h4 className="mc-subhead">
                  <T k="tac.coach.faced" />
                </h4>
                <Formations formations={coach.opponentFormations.slice(0, 4)} />
              </>
            )}
          </Panel>
          {halves && (
            <Panel fold title="tac.coach.adjust" note={<T k="tac.coach.adjustNote" />}>
              <CompareRows
                sets={[
                  {
                    id: "halves",
                    label: "tac.coach.adjust",
                    rows: [
                      { key: "mc.row.xg", us: halves.first.xg, them: halves.second.xg, places: 2 },
                      { key: "tac.m.possession", us: halves.first.possession, them: halves.second.possession, places: 0, suffix: "%" },
                    ],
                  },
                ]}
                us={<T k="tac.card.firstHalf" />}
                them={<T k="tac.card.secondHalf" />}
                same
              />
            </Panel>
          )}
          {state.known > 0 && (
            <Panel fold title="insights.state.title" note={<T k="insights.state.note" vars={{ count: state.known }} />}>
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
            </Panel>
          )}
        </>
      }
    />
  );
}

/* ---------- Next opponent ---------- */

/** Results as FotMob lists them: the score in a pill coloured by the result, then who it was against. */
function ResultList({ results }: { results: CrestResult[] }) {
  return (
    <ol className="mc-results">
      {[...results].reverse().map((result) => (
        <li key={result.key}>
          <span className="mc-result-pill" data-outcome={result.outcome}>
            <span className="sr-only">
              <OutcomeLetter outcome={result.outcome} />{" "}
            </span>
            <Score goalsFor={result.goalsFor} goalsAgainst={result.goalsAgainst} />
          </span>
          <Crest url={result.logoUrl} size={20} />
          <span className="mc-list-name">
            <Team name={result.opponent} />
          </span>
        </li>
      ))}
    </ol>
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
  const recentStyle = buildStyle(barca.slice(-FORM_WINDOW));
  const shape = buildShape(barca);
  const players = buildPlayers(barca);
  const coach = buildCoach(barca);
  const state = buildGameState(matches);
  const points = buildTalkingPoints(matches, reports);
  const h2h = summariseHeadToHead(headToHead);

  // Pictures: squad photos for FotMob's player names, crests for FotMob's club names.
  const photos = matchPhotos(
    [
      ...players.map((p) => p.name),
      ...shape.players.map((p) => p.name),
      ...shape.links.flatMap((l) => [l.a, l.b]),
      ...coach.mostStarted.map((p) => p.name),
    ],
    squad,
  );
  const crestOf = crestFinder(crests);
  const profiles = playerProfiles(players, photos);
  // The player the profile panel opens on: the biggest attacking threat.
  const lead = [...players].sort((a, b) => b.per90.xg + b.per90.xa - (a.per90.xg + a.per90.xa))[0]?.name ?? "";

  const opponentName = next?.opponent?.name ?? "";
  const opponentCrest = next?.opponent?.logoUrl ?? crestOf(opponentName);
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

  const vsRows = (us: TeamStyle, them: TeamStyle): CompareRow[] => [
    { key: "tac.m.possession", us: us.possession, them: them.possession, places: 0, suffix: "%" },
    { key: "tac.m.xgFor", hint: "tac.m.xgForHint", us: us.xgFor, them: them.xgFor, places: 2 },
    { key: "tac.m.xgAgainst", hint: "tac.m.xgAgainstHint", us: us.xgAgainst, them: them.xgAgainst, places: 2, lowerIsBetter: true },
    { key: "tac.m.shots", us: us.shots, them: them.shots, places: 1 },
    { key: "tac.m.bigChances", hint: "mc.hint.bigChances", us: us.bigChances, them: them.bigChances, places: 1 },
    { key: "tac.m.tilt", hint: "tac.m.tiltHint", us: us.fieldTilt, them: them.fieldTilt, places: 0, suffix: "%" },
    { key: "tac.m.ppda", hint: "tac.m.ppdaHint", us: us.ppda, them: them.ppda, places: 1, lowerIsBetter: true },
    { key: "tac.p.passAccuracy", us: us.passAccuracy, them: them.passAccuracy, places: 0, suffix: "%" },
  ];

  const opponentTab = (
    <>
      {next?.opponent && (
        <div className="page-gutter">
          <div className="ins-matchup">
            <span className="ins-matchup-crests" aria-hidden="true">
              <Crest url={BARCA_CREST_URL} size={44} />
              <span className="ins-matchup-vs">v</span>
              <Crest url={opponentCrest} size={44} />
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
        </div>
      )}
      <Layout
        main={
          <>
            {scouting ? (
              <Panel title="mc.vs.title" note={<T k="mc.vs.note" vars={{ ours: style.matches, theirs: opponentMatches.length }} />}>
                <CompareRows
                  sets={[{ id: "vs", label: "mc.vs.title", rows: vsRows(style, scouting.style) }]}
                  us={<Side crest={BARCA_CREST_URL} name="Barça" />}
                  them={<Side crest={opponentCrest} name={<Team name={opponentName} />} />}
                />
              </Panel>
            ) : (
              <Panel title="mc.vs.title">
                <p className="mc-panel-note">
                  <T k="tac.scout.empty" />
                </p>
              </Panel>
            )}
            <Panel title="mc.form.title">
              <div className="mc-two">
                <div>
                  <h4 className="mc-subhead mc-team-head">
                    <Crest url={BARCA_CREST_URL} size={20} /> Barça
                  </h4>
                  <ResultList results={recent.slice(-FORM_WINDOW)} />
                </div>
                {theirForm.length > 0 && (
                  <div>
                    <h4 className="mc-subhead mc-team-head">
                      <Crest url={opponentCrest} size={20} /> <Team name={opponentName} />
                    </h4>
                    <ResultList results={theirForm} />
                  </div>
                )}
              </div>
            </Panel>
            {scouting && scouting.players.length > 0 && (
              <Panel fold title="tac.scout.danger" note={<T k="tac.scout.dangerNote" />}>
                <PlayerCardList players={scouting.players} photos={noPhotos} tone="opponent" />
              </Panel>
            )}
          </>
        }
        rail={
          <>
            {h2h && (
              <Panel title="tac.scout.h2h" note={<T k="insights.h2h.note" vars={{ total: h2h.total, since: h2h.since }} />}>
                <div className="mc-h2h">
                  {(
                    [
                      ["W", h2h.wins, "stats.wins"],
                      ["D", h2h.draws, "stats.draws"],
                      ["L", h2h.losses, "stats.defeats"],
                    ] as const
                  ).map(([part, count, label]) => (
                    <div key={part} data-part={part} style={{ flexGrow: Math.max(count, 1) } as CSSProperties}>
                      <span className="mc-h2h-count">{count}</span>
                      <span className="mc-h2h-label">
                        <T k={label} />
                      </span>
                    </div>
                  ))}
                </div>
                <h4 className="mc-subhead">
                  <T k="insights.h2h.recent" />
                </h4>
                <MeetingList meetings={h2h.latest} />
              </Panel>
            )}
            {scouting && scouting.shape.formations.length > 0 && (
              <Panel fold title="tac.scout.shape">
                <SystemBlock formations={scouting.shape.formations} />
              </Panel>
            )}
          </>
        }
      />
    </>
  );

  return (
    <FocusProvider initial={lead || null}>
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
            <TableLine table={getTableContext(table)} />
          </div>
        </section>

        <InsightsTabs
          tabs={[
            {
              id: "style",
              label: "tac.tab.style",
              panel: barca.length > 0 ? <StyleTab style={style} recent={recentStyle} shape={shape} matches={barca} points={points} /> : empty,
            },
            {
              id: "shape",
              label: "tac.tab.shape",
              panel: barca.length > 0 ? <ShapeTab shape={shape} photos={photos} profiles={players.map((p) => p.name)} /> : empty,
            },
            {
              id: "players",
              label: "tac.tab.players",
              panel: players.length > 0 ? <PlayersTab players={players} photos={photos} profiles={profiles} lead={lead} /> : empty,
            },
            {
              id: "coach",
              label: "tac.tab.coach",
              panel: barca.length > 0 ? <CoachTab coach={coach} style={style} state={state} photos={photos} /> : empty,
            },
            { id: "opponent", label: "tac.tab.opponent", panel: opponentTab },
          ]}
        />

        <p className="page-gutter ins-source">
          <T k="insights.source" />
        </p>
      </div>
    </FocusProvider>
  );
}
