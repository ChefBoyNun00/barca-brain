"use client";

import { BARCA_CREST_URL } from "@/config/display";
import type { RoomSideStats } from "@/domain/match-room";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";
import { Crest } from "../insights/Face";

const ROWS: { stat: keyof RoomSideStats; label: TextKey; format: (value: number) => string }[] = [
  { stat: "xg", label: "bc.lm.xg", format: (value) => value.toFixed(2) },
  { stat: "possession", label: "bc.lm.possession", format: (value) => `${value}%` },
  { stat: "shots", label: "bc.lm.shots", format: String },
  { stat: "shotsOnTarget", label: "bc.lm.onTarget", format: String },
  { stat: "bigChances", label: "bc.lm.big", format: String },
];

/** The match in numbers, both sides on one bar each. A number the source left out has no row. */
export function MatchNumbers({
  stats,
  opponentCrest,
}: {
  stats: { barca: RoomSideStats; opponent: RoomSideStats };
  opponentCrest: string | null;
}) {
  const t = useT();
  const rows = ROWS.flatMap(({ stat, label, format }) => {
    const [ours, theirs] = [stats.barca[stat], stats.opponent[stat]];
    return ours === null || theirs === null ? [] : [{ label, ours, theirs, format }];
  });
  if (rows.length === 0) return null;
  return (
    <section className="room-section" aria-labelledby="room-numbers-title">
      <h2 id="room-numbers-title" className="nw-section-title">
        {t("bc.lm.numbers")}
      </h2>
      {/* Whose numbers are whose: Barça's badge over their column, the opponent's over the other. */}
      <div className="room-numbers-head">
        <Crest url={BARCA_CREST_URL} size={40} />
        <Crest url={opponentCrest} size={40} />
      </div>
      <dl className="br-compare-rows">
        {rows.map(({ label, ours, theirs, format }) => (
          <div key={label} className="br-compare-row">
            <dd className="br-compare-value" data-side="barca" data-better={ours > theirs || undefined} dir="ltr">
              {format(ours)}
            </dd>
            <dt className="br-compare-label">{t(label)}</dt>
            <dd className="br-compare-value" data-side="opponent" data-better={theirs > ours || undefined} dir="ltr">
              {format(theirs)}
            </dd>
            <dd className="br-compare-bar" aria-hidden="true">
              <span style={{ inlineSize: `${ours + theirs === 0 ? 50 : (ours / (ours + theirs)) * 100}%` }} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
