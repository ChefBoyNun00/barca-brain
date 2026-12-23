"use client";

import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import type { LeagueRow } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import { FormPips } from "../home/FormPips";
import { displayTeam } from "../home/format";

/** Barça's place before the table itself: position, points, the gap and the record. */
export function StandingSummary({ table }: { table: LeagueRow[] }) {
  const t = useT();
  const language = useLanguage();
  const barca = table.find((row) => row.isBarca);
  if (!barca) return null;

  // At the top, the gap is to the closest chaser; anywhere else, to the leader.
  const rival = table.find((row) => !row.isBarca);
  const gap = rival ? barca.points - rival.points : 0;
  const gapText =
    gap === 0
      ? t("bc.stakes.level")
      : gap > 0
        ? gap === 1
          ? t("bc.stakes.aheadOne")
          : t("bc.stakes.ahead", { gap })
        : gap === -1
          ? t("bc.stakes.behindOne")
          : t("bc.stakes.behind", { gap: -gap });
  const difference =
    barca.goalsFor === null || barca.goalsAgainst === null
      ? "–"
      : formatSigned(barca.goalsFor - barca.goalsAgainst);
  const record = [
    { label: "table.played" as const, value: barca.played ?? "–" },
    { label: "table.won" as const, value: barca.won ?? "–" },
    { label: "table.drawn" as const, value: barca.drawn ?? "–" },
    { label: "table.lost" as const, value: barca.lost ?? "–" },
    { label: "table.difference" as const, value: difference },
  ];

  return (
    <div className="ov-card st">
      <div className="st-top">
        <Image src={BARCA_CREST_URL} alt={t("common.barca")} width={64} height={64} unoptimized />
        <dl className="st-lead">
          <div>
            <dd>{barca.rank}</dd>
            <dt>{t("table.position")}</dt>
          </div>
          <div>
            <dd>{barca.points}</dd>
            <dt>{t("table.points")}</dt>
          </div>
        </dl>
      </div>
      {rival && (
        <p className="st-gap">
          {rival.logoUrl && <Image src={rival.logoUrl} alt="" width={24} height={24} unoptimized />}
          <bdi>{displayTeam(rival.name, language)}</bdi>
          <span>·</span>
          <span>{gapText}</span>
        </p>
      )}
      <dl className="st-record">
        {record.map(({ label, value }) => (
          <div key={label}>
            <dt>{t(label)}</dt>
            <dd dir="ltr">{value}</dd>
          </div>
        ))}
      </dl>
      {barca.form && (
        <div className="st-form">
          <span>{t("table.form")}</span>
          <FormPips form={barca.form} />
        </div>
      )}
    </div>
  );
}
