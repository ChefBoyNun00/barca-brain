// The Insights page's deeper segments, each answering one question fans ask: what really happened
// in the last match, are Barça as good as their results, what changes with the score, and where
// the goals come from. Every number comes from analysis.ts; this file only draws.

import type { CSSProperties } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { GAME_STATE_MIN_MINUTES, XG_TREND_WINDOW } from "@/config/match-stats";
import type { PlayerMatch } from "@/domain/match-stats";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import {
  oddsPercent,
  oddsVerdict,
  trendVerdict,
  type Attack,
  type Deserved,
  type Driver,
  type GameStates,
  type Race,
  type ResultOdds,
  type XgTrend,
} from "./analysis";
import { Crest, Face } from "./Face";
import { MatchDay, Score, Team, TextWithTeam } from "./Localized";
import { Big, fixed, ShotDots, ShotKey } from "./parts";
import { Person } from "./Person";
import { tipProps, xgText } from "./tip";
import type { SituationKey } from "./tactics";

const signed = (value: number, places: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(places)}`;

/* ---------- The xG race ---------- */

const goalClock = (minute: number, added: number | null) => (added ? `${minute}+${added}′` : `${minute}′`);

const RACE = { width: 340, height: 170, left: 26, right: 10, top: 10, bottom: 22 };

/** Each team's running xG over the match, as steps, with the goals on the lines. Time runs left to right in every language. */
export function RaceChart({ race, labelledBy }: { race: Race; labelledBy: string }) {
  const plotW = RACE.width - RACE.left - RACE.right;
  const plotH = RACE.height - RACE.top - RACE.bottom;
  const top = Math.max(1, Math.ceil(Math.max(race.ours.at(-1)?.xg ?? 0, race.theirs.at(-1)?.xg ?? 0)));
  const x = (minute: number) => RACE.left + (Math.min(minute, race.length) / race.length) * plotW;
  const y = (xg: number) => RACE.top + plotH - (xg / top) * plotH;
  const path = (points: Race["ours"]) =>
    points.map((p, i) => (i === 0 ? `M${x(p.minute)},${y(p.xg)}` : `H${x(p.minute)}V${y(p.xg)}`)).join("") + `H${x(race.length)}`;
  const valueAt = (points: Race["ours"], minute: number) => [...points].reverse().find((p) => p.minute <= minute)?.xg ?? 0;
  const ticks = [0, 15, 30, 45, 60, 75, 90];
  const gridlines = Array.from({ length: top }, (_, i) => i + 1);
  return (
    <svg viewBox={`0 0 ${RACE.width} ${RACE.height}`} className="an-race" data-anim role="img" aria-labelledby={labelledBy}>
      {gridlines.map((g) => (
        <g key={g}>
          <line x1={RACE.left} x2={RACE.width - RACE.right} y1={y(g)} y2={y(g)} className="an-grid" />
          <text x={RACE.left - 6} y={y(g) + 3} className="an-axis" textAnchor="end">
            {g.toFixed(1)}
          </text>
        </g>
      ))}
      <line x1={x(45)} x2={x(45)} y1={RACE.top} y2={RACE.top + plotH} className="an-half" />
      <line x1={RACE.left} x2={RACE.width - RACE.right} y1={y(0)} y2={y(0)} className="an-base" />
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={RACE.height - 6} className="an-axis" textAnchor="middle">
          {t}′
        </text>
      ))}
      <path d={path(race.theirs)} className="an-line" data-side="them" />
      <path d={path(race.ours)} className="an-line" data-side="us" />
      {race.goals.map((goal, i) => {
        const minute = Math.min(goal.minute, 90);
        const line = goal.forTeam ? race.ours : race.theirs;
        return (
          <circle
            key={i}
            cx={x(minute)}
            cy={y(valueAt(line, minute))}
            r={4.5}
            className="an-goal"
            data-side={goal.forTeam ? "us" : "them"}
            {...tipProps(
              goal.scorer
                ? { person: goal.scorer, rows: [["tip.minute", goalClock(goal.minute, goal.addedMinute)], ["tip.xgSoFar", xgText(valueAt(line, minute))]] }
                : { title: "bc.race.ownGoal", rows: [["tip.minute", goalClock(goal.minute, goal.addedMinute)]] },
            )}
          />
        );
      })}
    </svg>
  );
}

export function RaceLegend({ opponent }: { opponent: string }) {
  return (
    <p className="bc-legend">
      <span className="an-key" data-side="us">
        <Team name="Barça" />
      </span>
      <span className="an-key" data-side="them">
        <Team name={opponent} />
      </span>
      <span className="an-key" data-side="goal">
        <T k="tac.shots.goal" />
      </span>
    </p>
  );
}

/** The goals under the race: minute and scorer. Own goals have no shot, so no scorer. */
export function GoalList({ race, opponent }: { race: Race; opponent: string }) {
  return (
    <ol className="an-goals">
      {race.goals.map((goal, i) => (
        <li key={i} data-side={goal.forTeam ? "us" : "them"}>
          <span className="an-goals-min" dir="ltr">
            {goalClock(goal.minute, goal.addedMinute)}
          </span>
          <span className="an-goals-who">
            {goal.scorer ? <Person name={goal.scorer} /> : <T k="bc.race.ownGoal" />}
          </span>
          <span className="an-goals-team">
            <Team name={goal.forTeam ? "Barça" : opponent} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Odds of each result ---------- */

export function OddsBar({ odds }: { odds: ResultOdds }) {
  const pct = oddsPercent(odds);
  const parts: { key: "win" | "draw" | "loss"; label: TextKey; value: number }[] = [
    { key: "win", label: "bc.stakes.win", value: pct.win },
    { key: "draw", label: "bc.stakes.draw", value: pct.draw },
    { key: "loss", label: "bc.stakes.loss", value: pct.loss },
  ];
  return (
    <div className="an-odds" data-anim>
      <div className="an-odds-bar" aria-hidden="true">
        {parts.map((part) => (
          <span key={part.key} data-part={part.key} style={{ flexGrow: Math.max(part.value, 0.5) } as CSSProperties} />
        ))}
      </div>
      <dl className="an-odds-legend">
        {parts.map((part) => (
          <div key={part.key} data-part={part.key}>
            <dt>
              <T k={part.label} />
            </dt>
            <dd>
              <bdi dir="ltr">{part.value}%</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function OddsVerdictLine({ goalsFor, goalsAgainst, odds }: { goalsFor: number; goalsAgainst: number; odds: ResultOdds }) {
  const pct = oddsPercent(odds);
  return (
    <p className="bc-callout">
      <T k="bc.odds.body" vars={{ win: pct.win, draw: pct.draw, loss: pct.loss }} />{" "}
      <strong>
        <T k={`bc.odds.v.${oddsVerdict(goalsFor, goalsAgainst, odds)}`} />
      </strong>
    </p>
  );
}

/* ---------- Best on the night ---------- */

export function Stars({ players, photos }: { players: PlayerMatch[]; photos: Map<string, string> }) {
  return (
    <ol className="an-stars">
      {players.map((player) => (
        <li key={player.id}>
          <Face name={player.name} photo={photos.get(player.name) ?? null} size={56} />
          <span className="an-stars-name">
            <Person name={player.name} />
          </span>
          <span className="an-stars-line">
            {player.goals > 0 && <T k="bc.stars.goals" vars={{ count: player.goals }} />}
            {player.goals > 0 && player.assists > 0 && " · "}
            {player.assists > 0 && <T k="bc.stars.assists" vars={{ count: player.assists }} />}
            {player.goals === 0 && player.assists === 0 && <T k="bc.stars.minutes" vars={{ minutes: player.minutes }} />}
          </span>
          <span className="an-stars-rating" dir="ltr">
            {player.rating?.toFixed(1) ?? "–"}
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Points won against points deserved ---------- */

export function DeservedBigs({ deserved }: { deserved: Deserved }) {
  const diff = deserved.points - deserved.xPts;
  return (
    <div className="bc-bigs bc-bigs-wide">
      <Big value={String(deserved.points)} label={<T k="bc.xpts.points" />} accent />
      <Big value={deserved.xPts.toFixed(1)} label={<T k="bc.xpts.expected" />} />
      <Big value={signed(diff, 1)} label={<T k="bc.xpts.diff" />} hint={<T k="bc.xpts.diffHint" />} />
    </div>
  );
}

export function DeservedCallout({ deserved }: { deserved: Deserved }) {
  const diff = deserved.points - deserved.xPts;
  const tone = Math.abs(diff) < 2 ? "even" : diff > 0 ? "above" : "below";
  return (
    <p className="bc-callout">
      <T k={`bc.xpts.${tone}`} vars={{ diff: Math.abs(diff).toFixed(1) }} />
    </p>
  );
}

/** Each match: a bar for the points the chances were worth, a mark for the points won. Oldest on the left. */
export function DeservedChart({ deserved, crestOf }: { deserved: Deserved; crestOf: (name: string) => string | null }) {
  return (
    <div className="an-xpts" data-anim dir="ltr" role="img" aria-labelledby="an-xpts-title">
      {deserved.matches.map((m, i) => (
        <div
          key={m.id}
          className="an-xpts-col"
          style={{ "--i": i } as CSSProperties}
          data-points={m.points}
          {...tipProps({
            team: m.opponent,
            date: m.kickoffAt.toISOString(),
            score: [m.goalsFor, m.goalsAgainst],
            rows: [
              ["tip.points", String(m.points)],
              ["tip.xpts", m.xPts.toFixed(2)],
              ["tip.win", `${oddsPercent(m.odds).win}%`],
              ["tip.draw", `${oddsPercent(m.odds).draw}%`],
              ["tip.loss", `${oddsPercent(m.odds).loss}%`],
            ],
          })}
        >
          <span className="an-xpts-track">
            <span className="an-xpts-bar" style={{ "--h": `${(m.xPts / 3) * 100}%` } as CSSProperties} />
            <span className="an-xpts-mark" style={{ "--p": `${(m.points / 3) * 100}%` } as CSSProperties} />
          </span>
          <span className="an-xpts-crest">
            <Crest url={crestOf(m.opponent)} size={18} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function DeservedKey() {
  return (
    <p className="bc-legend">
      <span className="an-key" data-side="xpts">
        <T k="bc.xpts.key.bar" />
      </span>
      <span className="an-key" data-side="mark">
        <T k="bc.xpts.key.mark" />
      </span>
    </p>
  );
}

export function LuckLines({ deserved }: { deserved: Deserved }) {
  if (!deserved.luckiest && !deserved.unluckiest) return null;
  return (
    <ul className="an-facts">
      {deserved.luckiest && (
        <li>
          <TextWithTeam
            k="bc.xpts.luckiest"
            opponent={deserved.luckiest.opponent}
            vars={{ win: Math.round(deserved.luckiest.odds.win * 100) }}
          />{" "}
          (<Score goalsFor={deserved.luckiest.goalsFor} goalsAgainst={deserved.luckiest.goalsAgainst} />,{" "}
          <MatchDay date={deserved.luckiest.kickoffAt} />)
        </li>
      )}
      {deserved.unluckiest && (
        <li>
          <TextWithTeam
            k="bc.xpts.unluckiest"
            opponent={deserved.unluckiest.opponent}
            vars={{ win: Math.round(deserved.unluckiest.odds.win * 100) }}
          />{" "}
          (<Score goalsFor={deserved.unluckiest.goalsFor} goalsAgainst={deserved.unluckiest.goalsAgainst} />,{" "}
          <MatchDay date={deserved.unluckiest.kickoffAt} />)
        </li>
      )}
    </ul>
  );
}

/* ---------- The chance trend ---------- */

const TREND = { width: 340, height: 160, left: 26, right: 10, top: 10, bottom: 10 };

export function TrendChart({ trend, labelledBy }: { trend: XgTrend; labelledBy: string }) {
  const n = trend.points.length;
  const plotW = TREND.width - TREND.left - TREND.right;
  const plotH = TREND.height - TREND.top - TREND.bottom;
  const top = Math.max(1, Math.ceil(Math.max(...trend.points.map((p) => Math.max(p.xgFor, p.xgAgainst)))));
  const x = (i: number) => TREND.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (xg: number) => TREND.top + plotH - (xg / top) * plotH;
  const line = (pick: (p: XgTrend["points"][number]) => number) =>
    trend.points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(pick(p)).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${TREND.width} ${TREND.height}`} className="an-trend" data-anim role="img" aria-labelledby={labelledBy}>
      {Array.from({ length: top }, (_, i) => i + 1).map((g) => (
        <g key={g}>
          <line x1={TREND.left} x2={TREND.width - TREND.right} y1={y(g)} y2={y(g)} className="an-grid" />
          <text x={TREND.left - 6} y={y(g) + 3} className="an-axis" textAnchor="end">
            {g.toFixed(1)}
          </text>
        </g>
      ))}
      <line x1={TREND.left} x2={TREND.width - TREND.right} y1={y(0)} y2={y(0)} className="an-base" />
      {trend.points.map((p, i) => (
        <g key={p.id}>
          <circle cx={x(i)} cy={y(p.xgFor)} r={2.6} className="an-dot" data-side="us" />
          <circle cx={x(i)} cy={y(p.xgAgainst)} r={2.6} className="an-dot" data-side="them" />
        </g>
      ))}
      <path d={line((p) => p.rollingAgainst)} className="an-line" data-side="them" />
      <path d={line((p) => p.rollingFor)} className="an-line" data-side="us" />
      {trend.points.map((p, i) => (
        <rect
          key={`hit-${p.id}`}
          x={x(i) - plotW / Math.max(n - 1, 1) / 2}
          y={TREND.top}
          width={plotW / Math.max(n - 1, 1)}
          height={plotH}
          className="an-hit"
          {...tipProps({
            team: p.opponent,
            date: p.kickoffAt.toISOString(),
            score: [p.goalsFor, p.goalsAgainst],
            rows: [
              ["tip.xgFor", xgText(p.xgFor)],
              ["tip.xgAgainst", xgText(p.xgAgainst)],
              ["tip.rollingFor", xgText(p.rollingFor)],
              ["tip.rollingAgainst", xgText(p.rollingAgainst)],
            ],
          })}
        />
      ))}
    </svg>
  );
}

export function TrendKey() {
  return (
    <p className="bc-legend">
      <span className="an-key" data-side="us">
        <T k="bc.xgtrend.key.for" />
      </span>
      <span className="an-key" data-side="them">
        <T k="bc.xgtrend.key.against" />
      </span>
      <span className="bc-key-size">
        <T k="bc.xgtrend.key.dots" />
      </span>
    </p>
  );
}

export function TrendCallout({ trend }: { trend: XgTrend }) {
  const verdict = trendVerdict(trend);
  if (!verdict || !trend.first || !trend.last) return null;
  return (
    <p className="bc-callout">
      <T
        k="bc.xgtrend.body"
        vars={{
          window: XG_TREND_WINDOW,
          firstFor: trend.first.for.toFixed(2),
          firstAgainst: trend.first.against.toFixed(2),
          lastFor: trend.last.for.toFixed(2),
          lastAgainst: trend.last.against.toFixed(2),
        }}
      />{" "}
      <strong>
        <T k={`bc.xgtrend.${verdict.verdict}`} vars={{ change: Math.abs(verdict.change).toFixed(2) }} />
      </strong>
    </p>
  );
}

/* ---------- Ahead, level, behind ---------- */

export function GameStateTable({ states }: { states: GameStates }) {
  return (
    <div className="an-states">
      <div className="an-states-share" data-anim aria-hidden="true">
        {states.lines.map((line) => (
          <span key={line.state} data-state={line.state} style={{ flexGrow: Math.max(line.share, 0.5) } as CSSProperties}>
            {line.share >= 8 ? `${line.share}%` : ""}
          </span>
        ))}
      </div>
      <table className="an-states-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">
                <T k="bc.state.title" />
              </span>
            </th>
            <th scope="col">
              <T k="bc.state.col.time" />
            </th>
            <th scope="col">
              <T k="bc.state.col.for" />
            </th>
            <th scope="col">
              <T k="bc.state.col.against" />
            </th>
            <th scope="col">
              <T k="bc.state.col.goals" />
            </th>
          </tr>
        </thead>
        <tbody>
          {states.lines.map((line) => (
            <tr key={line.state} data-state={line.state}>
              <th scope="row">
                <span className="an-state-dot" aria-hidden="true" />
                <T k={`bc.state.${line.state}`} />
              </th>
              <td>
                <bdi dir="ltr">{line.share}%</bdi>
                <span className="an-sub">
                  <bdi dir="ltr">{line.minutes}′</bdi>
                </span>
              </td>
              <td>
                <bdi dir="ltr">{fixed(line.xgFor, 2)}</bdi>
              </td>
              <td>
                <bdi dir="ltr">{fixed(line.xgAgainst, 2)}</bdi>
              </td>
              <td>
                <Score goalsFor={line.goalsFor} goalsAgainst={line.goalsAgainst} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GameStateCallout({ states }: { states: GameStates }) {
  const lead = states.lines.find((l) => l.state === "leading");
  const level = states.lines.find((l) => l.state === "level");
  const trail = states.lines.find((l) => l.state === "trailing");
  if (!lead || !level || lead.xgFor === null || level.xgFor === null) return null;
  return (
    <p className="bc-callout">
      <T
        k={lead.xgFor >= level.xgFor ? "bc.state.keepsGoing" : "bc.state.easesOff"}
        vars={{ lead: lead.xgFor.toFixed(2), level: level.xgFor.toFixed(2) }}
      />
      {trail && trail.xgFor !== null && trail.xgAgainst !== null && (
        <>
          {" "}
          <T k="bc.state.chasing" vars={{ minutes: trail.minutes, trail: trail.xgFor.toFixed(2), against: trail.xgAgainst.toFixed(2) }} />
        </>
      )}
      {trail && trail.xgFor === null && (
        <>
          {" "}
          <T k="bc.state.rarelyBehind" vars={{ minutes: trail.minutes, min: GAME_STATE_MIN_MINUTES }} />
        </>
      )}
    </p>
  );
}

/* ---------- Attack ---------- */

export function AttackBigs({ attack }: { attack: Attack }) {
  return (
    <div className="bc-bigs bc-bigs-wide">
      <Big value={String(attack.scored)} label={<T k="bc.att.scored" />} accent />
      <Big value={fixed(attack.xgFor, 2)} label={<T k="bc.att.xg" />} />
      <Big value={fixed(attack.shotsFor, 1)} label={<T k="bc.att.shots" />} />
      <Big value={fixed(attack.bigChances, 1)} label={<T k="bc.att.big" />} />
      <Big value={fixed(attack.xgPerShot, 2)} label={<T k="bc.att.xgPerShot" />} hint={<T k="bc.att.xgPerShotHint" />} />
    </div>
  );
}

export function AttackMap({ attack }: { attack: Attack }) {
  return (
    <figure className="bc-figure" aria-labelledby="an-attack-shots">
      <figcaption id="an-attack-shots" className="sr-only">
        <T k="bc.att.map" />
      </figcaption>
      <ShotDots shots={attack.shots} side="for" labelledBy="an-attack-shots" />
      <ShotKey />
    </figure>
  );
}

const SITUATIONS: SituationKey[] = ["open-play", "fast-break", "set-piece", "penalty"];

export function ScoredTypes({ attack }: { attack: Attack }) {
  const rows: { key: TextKey; count: number }[] = [
    ...SITUATIONS.map((situation) => ({ key: `tac.situation.${situation}` as TextKey, count: attack.goalsBy[situation] })),
    { key: "bc.att.ownGoals" as TextKey, count: attack.ownGoals },
  ].filter((row) => row.count > 0);
  const most = Math.max(...rows.map((row) => row.count), 1);
  return (
    <ul className="bc-bars an-bars-for" data-anim>
      {rows.map((row) => (
        <li key={row.key}>
          <span className="bc-bars-label">
            <T k={row.key} />
          </span>
          <span className="bc-bars-track" aria-hidden="true">
            <span style={{ width: `${(row.count / most) * 100}%` }} />
          </span>
          <span className="bc-bars-value">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

export function ScoredSpells({ attack }: { attack: Attack }) {
  const spells = attack.spells;
  if (!spells) return null;
  const most = Math.max(...spells.map((s) => s.scored), 1);
  return (
    <ol className="bc-spells an-spells-for" data-anim dir="ltr">
      {spells.map((spell, i) => (
        <li key={spell.from} data-worst={spell.scored === most ? "" : undefined} style={{ "--i": i } as CSSProperties}>
          <span className="bc-spell-count">{spell.scored}</span>
          <span className="bc-spell-bar" style={{ "--h": `${(spell.scored / most) * 100}%` } as CSSProperties} aria-hidden="true" />
          <span className="bc-spell-time">
            {spell.from}–{spell.to}′
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The final third seen from above, attacking up: how the completed passes split across it. */
export function LanesStrip({ lanes }: { lanes: NonNullable<Attack["lanes"]> }) {
  const parts = [
    { key: "left" as const, value: lanes.left },
    { key: "centre" as const, value: lanes.centre },
    { key: "right" as const, value: lanes.right },
  ];
  const most = Math.max(...parts.map((p) => p.value));
  return (
    <ol className="an-lanes" dir="ltr">
      {parts.map((part) => (
        <li key={part.key} data-top={part.value === most ? "" : undefined} style={{ "--share": part.value } as CSSProperties}>
          <span className="an-lanes-value">{part.value}%</span>
          <span className="an-lanes-label">
            <T k={`bc.lanes.${part.key}`} />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Drivers({ drivers, photos }: { drivers: Driver[]; photos: Map<string, string> }) {
  const most = Math.max(...drivers.map((d) => d.xg90 + d.xa90), 0.01);
  return (
    <ol className="an-drivers" data-anim>
      {drivers.map((d) => (
        <li
          key={d.name}
          {...tipProps({
            person: d.name,
            rows: [
              ["tip.minutes", String(d.minutes)],
              ["tip.goals", String(d.goals)],
              ["tip.assists", String(d.assists)],
              ["tip.xg90", d.xg90.toFixed(2)],
              ["tip.xa90", d.xa90.toFixed(2)],
            ],
          })}
        >
          <Face name={d.name} photo={photos.get(d.name) ?? null} size={44} />
          <div className="an-drivers-main">
            <p className="an-drivers-name">
              <Person name={d.name} />
            </p>
            <span className="an-drivers-bar" aria-hidden="true">
              <span data-part="xg" style={{ width: `${(d.xg90 / most) * 100}%` }} />
              <span data-part="xa" style={{ width: `${(d.xa90 / most) * 100}%` }} />
            </span>
            <p className="an-drivers-line">
              <T k="bc.drivers.ga" vars={{ goals: d.goals, assists: d.assists }} />
              {" · "}
              <bdi className="an-nowrap" dir="ltr">
                xG {d.xg90.toFixed(2)}
              </bdi>
              {" · "}
              <bdi className="an-nowrap" dir="ltr">
                xA {d.xa90.toFixed(2)}
              </bdi>
              {" · "}
              <T k="bc.drivers.share" vars={{ share: d.share }} />
            </p>
          </div>
          <span className="an-drivers-total" dir="ltr">
            {(d.xg90 + d.xa90).toFixed(2)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function DriversKey() {
  return (
    <p className="bc-legend">
      <span className="an-key" data-side="xg">
        <T k="bc.drivers.key.xg" />
      </span>
      <span className="an-key" data-side="xa">
        <T k="bc.drivers.key.xa" />
      </span>
    </p>
  );
}

/** The crest pair over the last match's mirrored numbers. */
export function MatchHead({ opponent, opponentCrest, goalsFor, goalsAgainst }: { opponent: string; opponentCrest: string | null; goalsFor: number; goalsAgainst: number }) {
  return (
    <div className="an-matchhead">
      <span className="an-matchhead-side">
        <Crest url={BARCA_CREST_URL} size={40} fit />
        <Team name="Barça" />
      </span>
      <span className="an-matchhead-score" dir="ltr">
        <Score goalsFor={goalsFor} goalsAgainst={goalsAgainst} />
      </span>
      <span className="an-matchhead-side" data-side="them">
        <Team name={opponent} />
        <Crest url={opponentCrest} size={40} fit />
      </span>
    </div>
  );
}
