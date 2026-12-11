// The brain's pictures, drawn from the numbers with plain HTML and CSS: the rank board, goals by
// half, results after half-time, the records and the scorers. Server components; the words inside
// them switch language on the client.

import type { CSSProperties, ReactNode } from "react";
import type { CompetitionScorer } from "@/domain/brain";
import { T } from "@/i18n/language";
import { BARCA_CREST_URL } from "@/config/display";
import { Crest, Face } from "../Face";
import { Person } from "../Person";
import { Team } from "../Localized";
import { pointsPerMatch, type HalfTimeState, type TeamProfile, type TeamRecord } from "./profile";
import type { MetricKey, Rank } from "./ranks";
import { MetricName, MetricValue, RankText, WithTeam } from "./Words";

/* ---------- A block: a heading, an optional note, the picture ---------- */

export function Block({
  title,
  note,
  children,
  wide = false,
}: {
  title: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className="br-block" data-wide={wide ? "" : undefined}>
      <h3 className="br-block-title">{title}</h3>
      {note && <p className="br-block-note">{note}</p>}
      {children}
    </section>
  );
}

/* ---------- The rank board ---------- */

export type BoardRow = { metric: MetricKey; barca: Rank | undefined; opponent?: Rank | undefined; marked?: boolean };

/** Where along the line a rank sits: 0 at 1st, 1 at last. */
const along = (rank: Rank) => (rank.of <= 1 ? 0 : (rank.rank - 1) / (rank.of - 1));

/** A club's crest riding along the line to its rank; a plain dot when the crest is missing. */
function Marker({ rank, side, index, crest }: { rank: Rank; side: "barca" | "opponent"; index: number; crest: string | null }) {
  return (
    <span
      className="br-marker"
      data-side={side}
      style={{ "--at": along(rank), "--i": index } as CSSProperties}
      aria-hidden="true"
    >
      <Crest url={crest} size={22} fit />
    </span>
  );
}

export function RankBoard({
  rows,
  opponent,
  opponentCrest = null,
}: {
  rows: BoardRow[];
  opponent?: string;
  opponentCrest?: string | null;
}) {
  const shown = rows.filter((row) => row.barca || row.opponent);
  return (
    <div className="br-board">
      {opponent !== undefined && (
        <p className="br-legend" aria-hidden="true">
          <span className="br-legend-item" data-side="barca">
            <Crest url={BARCA_CREST_URL} size={20} fit />
            <T k="brain.side.barca" />
          </span>
          <span className="br-legend-item" data-side="opponent">
            <Crest url={opponentCrest} size={20} fit />
            <Team name={opponent} />
          </span>
        </p>
      )}
      <ol className="br-board-rows">
        {shown.map((row, index) => (
          <li key={row.metric} className="br-board-row" data-marked={row.marked ? "" : undefined}>
            <span className="br-board-label">
              <MetricName metric={row.metric} />
            </span>
            <span className="br-track" aria-hidden="true">
              {row.opponent && <Marker rank={row.opponent} side="opponent" index={index} crest={opponentCrest} />}
              {row.barca && <Marker rank={row.barca} side="barca" index={index} crest={BARCA_CREST_URL} />}
            </span>
            <span className="br-board-ranks">
              {row.barca && (
                <span data-side="barca">
                  {opponent !== undefined && (
                    <span className="sr-only">
                      <T k="brain.side.barca" />:{" "}
                    </span>
                  )}
                  <RankText rank={row.barca} />
                  <span className="br-board-value">
                    {" · "}
                    <MetricValue value={row.barca.value} format={row.barca.format} />
                  </span>
                </span>
              )}
              {row.opponent && opponent !== undefined && (
                <span data-side="opponent">
                  <span className="sr-only">
                    <Team name={opponent} />:{" "}
                  </span>
                  <RankText rank={row.opponent} />
                  <span className="br-board-value">
                    {" · "}
                    <MetricValue value={row.opponent.value} format={row.opponent.format} />
                  </span>
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Goals by half ---------- */

const perMatch = (goals: number, matches: number) => (matches === 0 ? 0 : goals / matches);

/** One pairing: one side's goals for against the other's goals against, half by half. */
function HalfPair({
  title,
  first,
  second,
  max,
  tone,
}: {
  title: ReactNode;
  first: number[];
  second: number[];
  max: number;
  tone: "barca" | "opponent";
}) {
  const bar = (value: number, side: "a" | "b") => (
    <span key={side} className="br-hbar" data-side={side} style={{ "--w": max === 0 ? 0 : value / max } as CSSProperties}>
      <span className="br-hbar-value">{value.toFixed(1)}</span>
    </span>
  );
  return (
    <div className="br-halfpair" data-tone={tone}>
      <p className="br-halfpair-title">{title}</p>
      <dl className="br-halfpair-rows">
        <div>
          <dt>
            <T k="brain.halves.first" />
          </dt>
          <dd>{first.map((value, index) => bar(value, index === 0 ? "a" : "b"))}</dd>
        </div>
        <div>
          <dt>
            <T k="brain.halves.second" />
          </dt>
          <dd>{second.map((value, index) => bar(value, index === 0 ? "a" : "b"))}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Where Barça's goals meet the opponent's leaks, half by half, and the other way round. */
export function HalvesMatchup({ barca, opponent, name }: { barca: TeamProfile; opponent: TeamProfile; name: string }) {
  const b = barca.halves;
  const o = opponent.halves;
  const values = {
    ourFirst: [perMatch(b.scoredFirst, b.matches), perMatch(o.concededFirst, o.matches)] as [number, number],
    ourSecond: [perMatch(b.scoredSecond, b.matches), perMatch(o.concededSecond, o.matches)] as [number, number],
    theirFirst: [perMatch(o.scoredFirst, o.matches), perMatch(b.concededFirst, b.matches)] as [number, number],
    theirSecond: [perMatch(o.scoredSecond, o.matches), perMatch(b.concededSecond, b.matches)] as [number, number],
  };
  const max = Math.max(...Object.values(values).flat());
  return (
    <div className="br-halves">
      <HalfPair
        tone="barca"
        title={<WithTeam k="brain.halves.ourAttack" opponent={name} />}
        first={values.ourFirst}
        second={values.ourSecond}
        max={max}
      />
      <HalfPair
        tone="opponent"
        title={<WithTeam k="brain.halves.theirAttack" opponent={name} />}
        first={values.theirFirst}
        second={values.theirSecond}
        max={max}
      />
    </div>
  );
}

/** One team's own goals by half, scored and conceded. */
export function HalvesSolo({ profile }: { profile: TeamProfile }) {
  const h = profile.halves;
  const scored: [number, number] = [perMatch(h.scoredFirst, h.matches), perMatch(h.scoredSecond, h.matches)];
  const conceded: [number, number] = [perMatch(h.concededFirst, h.matches), perMatch(h.concededSecond, h.matches)];
  const max = Math.max(...scored, ...conceded);
  return (
    <div className="br-halves">
      <HalfPair tone="barca" title={<T k="brain.halves.barcaScored" />} first={[scored[0]]} second={[scored[1]]} max={max} />
      <HalfPair
        tone="opponent"
        title={<T k="brain.halves.barcaConceded" />}
        first={[conceded[0]]}
        second={[conceded[1]]}
        max={max}
      />
    </div>
  );
}

/* ---------- After half-time ---------- */

const STATES: HalfTimeState[] = ["leading", "level", "trailing"];

function Wdl({ record }: { record: TeamRecord }) {
  if (record.played === 0) {
    return (
      <span className="br-wdl-none">
        <T k="brain.ht.never" />
      </span>
    );
  }
  const part = (count: number, outcome: "W" | "D" | "L") =>
    count > 0 ? (
      <span className="br-wdl-part" data-outcome={outcome} style={{ "--n": count } as CSSProperties}>
        {count}
      </span>
    ) : null;
  return (
    <span className="br-wdl" style={{ "--total": record.played } as CSSProperties}>
      <span className="sr-only">
        <T k="brain.wdl.aria" vars={{ won: record.won, drawn: record.drawn, lost: record.lost }} />
      </span>
      <span className="br-wdl-bar" aria-hidden="true">
        {part(record.won, "W")}
        {part(record.drawn, "D")}
        {part(record.lost, "L")}
      </span>
    </span>
  );
}

export function AfterHalfTime({ sides }: { sides: { label: ReactNode; profile: TeamProfile }[] }) {
  return (
    <table className="br-table br-ht">
      <thead>
        <tr>
          <td />
          {sides.map((side, index) => (
            <th key={index} scope="col">
              {side.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {STATES.map((state) => (
          <tr key={state}>
            <th scope="row">
              <T k={`brain.ht.${state}`} />
            </th>
            {sides.map((side, index) => (
              <td key={index}>
                <Wdl record={side.profile.afterHalfTime[state]} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WdlKey() {
  return (
    <p className="br-wdl-key" aria-hidden="true">
      <span data-outcome="W">
        <T k="brain.wdl.won" />
      </span>
      <span data-outcome="D">
        <T k="brain.wdl.drawn" />
      </span>
      <span data-outcome="L">
        <T k="brain.wdl.lost" />
      </span>
    </p>
  );
}

/* ---------- The records ---------- */

type RecordRow = "overall" | "home" | "away" | "top" | "bottom";

function recordFor(profile: TeamProfile, row: RecordRow): TeamRecord | null {
  if (row === "overall") return profile.overall;
  if (row === "home") return profile.home;
  if (row === "away") return profile.away;
  if (row === "top") return profile.vsTopHalf;
  return profile.vsBottomHalf;
}

function RecordCell({ record }: { record: TeamRecord | null }) {
  if (!record || record.played === 0) return <span className="br-faint">–</span>;
  const ppg = pointsPerMatch(record) ?? 0;
  return (
    <>
      <span className="br-record-wdl" dir="ltr">
        <T k="brain.record.cell" vars={{ won: record.won, drawn: record.drawn, lost: record.lost }} />
      </span>
      <span className="br-record-ppg">
        <T k="brain.value.ppg" vars={{ value: ppg.toFixed(1) }} />
      </span>
    </>
  );
}

/** Each side's record, overall, by venue and against each half of the table. `marked` rows are this match's venues. */
export function Records({
  sides,
  marked = {},
}: {
  sides: { label: ReactNode; profile: TeamProfile }[];
  marked?: Partial<Record<number, RecordRow>>;
}) {
  const rows: RecordRow[] = ["overall", "home", "away", "top", "bottom"];
  return (
    <table className="br-table br-records">
      <thead>
        <tr>
          <td />
          {sides.map((side, index) => (
            <th key={index} scope="col">
              {side.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row}>
            <th scope="row">
              <T k={`brain.record.${row}`} />
            </th>
            {sides.map((side, index) => (
              <td key={index} data-marked={marked[index] === row ? "" : undefined}>
                <RecordCell record={recordFor(side.profile, row)} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- Scorers ---------- */

export function Scorers({
  scorers,
  teamGoals,
  photos,
  tone,
}: {
  scorers: CompetitionScorer[];
  teamGoals: number;
  /** Squad photos by scorer name; only Barça's players have them. */
  photos?: Map<string, string>;
  tone?: "opponent";
}) {
  if (scorers.length === 0) {
    return (
      <p className="br-faint">
        <T k="brain.scorers.none" />
      </p>
    );
  }
  return (
    <ol className="br-scorers">
      {scorers.map((scorer) => {
        const share = teamGoals === 0 ? 0 : scorer.goals / teamGoals;
        return (
          <li key={scorer.name} style={{ "--share": share } as CSSProperties}>
            <span className="br-scorer-face">
              <Face name={scorer.name} photo={photos?.get(scorer.name) ?? null} size={44} tone={tone} />
            </span>
            <span className="br-scorer-name">
              <Person name={scorer.name} />
            </span>
            <span className="br-scorer-goals">
              {scorer.goals === 1 ? <T k="brain.scorers.goalsOne" /> : <T k="brain.scorers.goals" vars={{ goals: scorer.goals }} />}
            </span>
            <span className="br-scorer-share">
              <T k="brain.scorers.share" vars={{ share: Math.round(share * 100) }} />
            </span>
            <span className="br-scorer-bar" aria-hidden="true" />
          </li>
        );
      })}
    </ol>
  );
}
