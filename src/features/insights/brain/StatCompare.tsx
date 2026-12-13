"use client";

import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import type { TextKey } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import type { TeamProfile } from "./profile";

type Row = {
  label: TextKey;
  barca: number;
  opponent: number;
  /** Out of how many, when the number is a record such as "5/5": the bar then compares rates. */
  of?: { barca: number; opponent: number };
  lowerIsBetter?: boolean;
};

/**
 * Where this match is likely decided, as FotMob's team stats show numbers: each value on its
 * side and one bar split in proportion, Barça's share in blau and the opponent's in grana.
 * It takes the place of the written preview: the same points (the second half, leads at the
 * break, the top of the table) read at a glance. The tape above already has the season averages.
 */
export function StatCompare({
  barca,
  opponent,
  opponentCrest,
}: {
  barca: TeamProfile;
  opponent: TeamProfile;
  opponentCrest: string | null;
}) {
  const leads = (p: TeamProfile) => p.afterHalfTime.leading;
  const rows: Row[] = [
    { label: "brain.metric.scoredSecondHalf", barca: barca.halves.scoredSecond, opponent: opponent.halves.scoredSecond },
    {
      label: "brain.metric.concededSecondHalf",
      barca: barca.halves.concededSecond,
      opponent: opponent.halves.concededSecond,
      lowerIsBetter: true,
    },
    {
      label: "brain.metric.concededFirstHalf",
      barca: barca.halves.concededFirst,
      opponent: opponent.halves.concededFirst,
      lowerIsBetter: true,
    },
    {
      label: "brain.metric.leadsKept",
      barca: leads(barca).won,
      opponent: leads(opponent).won,
      of: { barca: leads(barca).played, opponent: leads(opponent).played },
    },
  ];
  // Points against the top half of the table, when there is a table to split by.
  if (barca.vsTopHalf && opponent.vsTopHalf) {
    rows.push({
      label: "brain.metric.vsTopHalf",
      barca: barca.vsTopHalf.points,
      opponent: opponent.vsTopHalf.points,
      of: { barca: barca.vsTopHalf.played * 3, opponent: opponent.vsTopHalf.played * 3 },
    });
  }

  return (
    <section className="ov-card br-compare">
      <div className="br-compare-head">
        <Image src={BARCA_CREST_URL} alt="" width={28} height={28} unoptimized />
        <h3 className="ov-title">
          <T k="brain.halves.title" />
        </h3>
        {opponentCrest ? (
          <Image src={opponentCrest} alt="" width={28} height={28} unoptimized />
        ) : (
          <span className="ov-crest-blank" />
        )}
      </div>
      <dl className="br-compare-rows">
        {rows.map(({ label, barca: ours, opponent: theirs, of, lowerIsBetter }) => {
          // A record compares as a rate (13/13 and 5/5 are level); a count compares as it is.
          const a = of ? (of.barca === 0 ? 0 : ours / of.barca) : ours;
          const b = of ? (of.opponent === 0 ? 0 : theirs / of.opponent) : theirs;
          const share = a + b === 0 ? 50 : (a / (a + b)) * 100;
          const better = a === b ? null : (a > b) !== Boolean(lowerIsBetter) ? "barca" : "opponent";
          const text = (value: number, out: number | undefined) => (out === undefined ? `${value}` : `${value}/${out}`);
          return (
            <div key={label} className="br-compare-row">
              <dd className="br-compare-value" data-side="barca" data-better={better === "barca" || undefined} dir="ltr">
                {text(ours, of?.barca)}
              </dd>
              <dt className="br-compare-label">
                <T k={label} />
              </dt>
              <dd
                className="br-compare-value"
                data-side="opponent"
                data-better={better === "opponent" || undefined}
                dir="ltr"
              >
                {text(theirs, of?.opponent)}
              </dd>
              <dd className="br-compare-bar" aria-hidden="true">
                <span style={{ inlineSize: `${share}%` }} />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
