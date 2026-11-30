import type { CSSProperties } from "react";
import { connection } from "next/server";
import { FORM_MIN_MATCHES, FORM_WINDOW } from "@/config/match-stats";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import type { Record3 } from "../stats/season-stats";
import { GoalTimingChart, RollingFormChart, XgByMatchChart } from "./charts";
import { getInsightsData } from "./get-insights-data";
import {
  buildGameState,
  buildMomentum,
  buildTactics,
  buildTalkingPoints,
  getTableContext,
  summariseHeadToHead,
  type Momentum,
  type Rates,
  type TalkingPoint,
  type Tactics,
} from "./insights";
import { ClubRecords, FormStrip, Kickoff, MeetingList, Score, TextWithTeam, ThisWeekInHistory } from "./Localized";

const one = (value: number) => value.toFixed(1);
const two = (value: number) => value.toFixed(2);

/* ---------- Momentum ---------- */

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

type CompareRow = { label: TextKey; recent: number | null; before: number | null; higherIsBetter: boolean; places: number };

function CompareTable({ momentum }: { momentum: Momentum }) {
  const { recent, before } = momentum;
  if (!before) return null;
  const rows: CompareRow[] = [
    { label: "insights.compare.points", recent: recent.pointsPerMatch, before: before.pointsPerMatch, higherIsBetter: true, places: 1 },
    { label: "insights.compare.goalsFor", recent: recent.goalsFor, before: before.goalsFor, higherIsBetter: true, places: 1 },
    { label: "insights.compare.goalsAgainst", recent: recent.goalsAgainst, before: before.goalsAgainst, higherIsBetter: false, places: 1 },
    { label: "insights.compare.xgFor", recent: recent.xgFor, before: before.xgFor, higherIsBetter: true, places: 2 },
    { label: "insights.compare.xgAgainst", recent: recent.xgAgainst, before: before.xgAgainst, higherIsBetter: false, places: 2 },
  ];
  return (
    <table className="ins-compare">
      <caption className="stats-heading">
        <T k="insights.compare.title" vars={{ window: FORM_WINDOW }} />
      </caption>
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

/* ---------- Tactics ---------- */

function Tile({
  label,
  hint,
  value,
  index,
  hintVars,
}: {
  label: TextKey;
  hint: TextKey;
  value: string | null;
  index: number;
  hintVars?: Record<string, string | number>;
}) {
  if (value === null) return null;
  return (
    <div className="num-tile ins-tile" style={{ "--i": index } as CSSProperties}>
      <span className="num-tile-value">{value}</span>
      <span className="num-tile-label">
        <T k={label} />
      </span>
      <span className="ins-tile-hint">
        <T k={hint} vars={hintVars} />
      </span>
    </div>
  );
}

const pct = (value: number | null) => (value === null ? null : `${value}%`);
const num = (value: number | null, places = 1) => (value === null ? null : value.toFixed(places));

function TacticalTiles({ tactics }: { tactics: Tactics }) {
  const a = tactics.averages;
  const tiles = [
    { label: "insights.stat.possession", hint: "insights.stat.possessionHint", value: pct(a.possession) },
    { label: "insights.stat.xgFor", hint: "insights.stat.xgForHint", value: num(a.xgFor, 2) },
    { label: "insights.stat.xgAgainst", hint: "insights.stat.xgAgainstHint", value: num(a.xgAgainst, 2) },
    {
      label: "insights.stat.shots",
      hint: "insights.stat.shotsHint",
      value: num(a.shots),
      hintVars: { onTarget: num(a.shotsOnTarget) ?? "–", against: num(a.shotsAgainst) ?? "–" },
    },
    { label: "insights.stat.bigChances", hint: "insights.stat.bigChancesHint", value: num(a.bigChances) },
    { label: "insights.stat.passAccuracy", hint: "insights.stat.passAccuracyHint", value: pct(a.passAccuracy) },
    { label: "insights.stat.fieldTilt", hint: "insights.stat.fieldTiltHint", value: pct(a.fieldTilt) },
    { label: "insights.stat.boxTouches", hint: "insights.stat.boxTouchesHint", value: num(a.boxTouches, 0) },
    { label: "insights.stat.duelsWon", hint: "insights.stat.duelsWonHint", value: pct(a.duelsWon) },
    { label: "insights.stat.ballWins", hint: "insights.stat.ballWinsHint", value: num(a.ballWins) },
    { label: "insights.stat.setPiece", hint: "insights.stat.setPieceHint", value: pct(a.setPieceShare) },
  ] satisfies { label: TextKey; hint: TextKey; value: string | null; hintVars?: Record<string, string | number> }[];
  return (
    <div className="num-grid ins-tiles">
      {tiles.map((tile, index) => (
        <Tile key={tile.label} index={index} {...tile} />
      ))}
    </div>
  );
}

/** Finishing and defending against xG: the two numbers fans argue about most. */
function XgVerdicts({ tactics }: { tactics: Tactics }) {
  const { finishing, defending } = tactics;
  if (!finishing && !defending) return null;
  const tone = (difference: number) => (Math.abs(difference) < 2 ? "even" : difference > 0 ? "over" : "under");
  const finishingDiff = finishing ? finishing.goals - finishing.xg : 0;
  const defendingDiff = defending ? defending.xg - defending.conceded : 0;
  return (
    <div className="ins-verdicts">
      {finishing && (
        <div>
          <h3 className="stats-heading">
            <T k="insights.finishing.title" />
          </h3>
          <p className="ins-verdict-figure">{formatSigned(Number(one(finishingDiff)))}</p>
          <p>
            <T k="insights.finishing.body" vars={{ goals: finishing.goals, xg: one(finishing.xg) }} />{" "}
            <T
              k={`insights.finishing.${tone(finishingDiff)}`}
              vars={{ diff: one(Math.abs(finishingDiff)) }}
            />
          </p>
        </div>
      )}
      {defending && (
        <div>
          <h3 className="stats-heading">
            <T k="insights.defending.title" />
          </h3>
          <p className="ins-verdict-figure">{formatSigned(Number(one(defendingDiff)))}</p>
          <p>
            <T k="insights.defending.body" vars={{ conceded: defending.conceded, xg: one(defending.xg) }} />{" "}
            <T
              k={`insights.defending.${tone(defendingDiff)}`}
              vars={{ diff: one(Math.abs(defendingDiff)) }}
            />
          </p>
        </div>
      )}
    </div>
  );
}

function Formations({ tactics }: { tactics: Tactics }) {
  if (tactics.formations.length === 0) return null;
  const most = tactics.formations[0]?.count ?? 1;
  return (
    <div className="ins-block">
      <h3 className="stats-heading">
        <T k="insights.formations.title" />
      </h3>
      <ul className="ins-formations">
        {tactics.formations.map(({ formation, count }) => (
          <li key={formation}>
            <span className="ins-formation-name" dir="ltr">
              {formation}
            </span>
            <span className="ins-formation-bar" aria-hidden="true">
              <span style={{ width: `${(count / most) * 100}%` }} />
            </span>
            <span className="ins-formation-count">
              {count === 1 ? <T k="insights.formations.one" /> : <T k="insights.formations.count" vars={{ count }} />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
        <p className="ins-muted">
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

function GameStateBlock({ state }: { state: ReturnType<typeof buildGameState> }) {
  if (state.known === 0) return null;
  return (
    <div className="ins-block">
      <h3 className="stats-heading">
        <T k="insights.state.title" />
      </h3>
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

/* ---------- The page ---------- */

/** Runs per request, so the numbers are as fresh as the last hourly import. */
export async function InsightsPage() {
  await connection();
  const now = new Date();
  const { matches, table, stats, next, headToHead } = await getInsightsData(now);
  const momentum = buildMomentum(matches, stats);
  const tactics = buildTactics(matches, stats);
  const state = buildGameState(matches);
  const points = buildTalkingPoints(matches, stats);
  const h2h = next ? summariseHeadToHead(next, headToHead) : null;
  const played = momentum.rolling.length;

  return (
    <div className="insights">
      <section aria-labelledby="insights-title" className="page-gutter section ins-hero">
        <p className="kicker">
          <T k="insights.kicker" vars={{ played }} />
        </p>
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
        <div className="ins-two">
          <CompareTable momentum={momentum} />
          <RollingFormChart rolling={momentum.rolling} />
        </div>
      </section>

      <section aria-labelledby="tactics-title" className="page-gutter section">
        <h2 id="tactics-title" className="section-title">
          <T k="insights.tactics.title" />
        </h2>
        {tactics.matches === 0 ? (
          <p className="section-note">
            <T k="insights.tactics.empty" />
          </p>
        ) : (
          <>
            <p className="section-note">
              <T k="insights.tactics.note" vars={{ count: tactics.matches }} />
            </p>
            <TacticalTiles tactics={tactics} />
            <XgVerdicts tactics={tactics} />
            <XgByMatchChart lines={tactics.perMatch} />
            <div className="ins-two">
              {tactics.goalTiming && <GoalTimingChart timing={tactics.goalTiming} />}
              <Formations tactics={tactics} />
            </div>
          </>
        )}
        <div className="ins-two">
          <GameStateBlock state={state} />
          {points.length > 0 && (
            <div className="ins-block">
              <h3 className="stats-heading">
                <T k="insights.points.title" />
              </h3>
              <ul className="ins-points">
                {points.map((point) => (
                  <li key={point.kind}>
                    <Point point={point} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="history-title" className="page-gutter section">
        <h2 id="history-title" className="section-title">
          <T k="insights.history.title" />
        </h2>
        {h2h && (
          <div className="ins-block ins-h2h">
            <h3 className="stats-heading">
              <TextWithTeam k="insights.h2h.title" opponent={h2h.opponent} />
            </h3>
            <p className="ins-chart-note">
              <Kickoff date={h2h.kickoffAt} /> · <T k={h2h.isHome ? "insights.h2h.home" : "insights.h2h.away"} />
            </p>
            <div className="num-grid ins-h2h-tiles">
              <div className="num-tile">
                <span className="num-tile-value">{h2h.wins}</span>
                <span className="num-tile-label">
                  <T k="stats.wins" />
                </span>
              </div>
              <div className="num-tile">
                <span className="num-tile-value">{h2h.draws}</span>
                <span className="num-tile-label">
                  <T k="stats.draws" />
                </span>
              </div>
              <div className="num-tile">
                <span className="num-tile-value">{h2h.losses}</span>
                <span className="num-tile-label">
                  <T k="stats.defeats" />
                </span>
              </div>
              <div className="num-tile">
                <span className="num-tile-value">
                  <Score goalsFor={h2h.goalsFor} goalsAgainst={h2h.goalsAgainst} />
                </span>
                <span className="num-tile-label">
                  <T k="insights.h2h.goals" />
                </span>
              </div>
            </div>
            <p className="ins-chart-note">
              <T k="insights.h2h.note" vars={{ total: h2h.total, since: h2h.since }} />
            </p>
            <h4 className="ins-subheading">
              <T k="insights.h2h.recent" />
            </h4>
            <MeetingList meetings={h2h.latest} />
          </div>
        )}
        <ThisWeekInHistory now={now} />
        <div className="ins-block">
          <h3 className="stats-heading">
            <T k="insights.records.title" />
          </h3>
          <p className="ins-chart-note">
            <T k="insights.records.note" />
          </p>
          <ClubRecords />
        </div>
        <p className="ins-source">
          <T k="insights.source" />
        </p>
      </section>
    </div>
  );
}
