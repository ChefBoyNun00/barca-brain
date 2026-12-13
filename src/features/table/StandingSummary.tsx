"use client";

import Image from "next/image";
import Link from "next/link";
import { BARCA_CREST_URL } from "@/config/display";
import type { LeagueRow, SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import { FormPips } from "../home/FormPips";
import { displayTeam, formatKickoff } from "../home/format";
import { describeMatch } from "../home/season-story";

type StandingSummaryProps = { table: LeagueRow[]; next: SeasonMatch | null };

/** Barça's place before the table itself: position, points, the gap, and the next league game. */
export function StandingSummary({ table, next }: StandingSummaryProps) {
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
    <div className="gl-standing-row mt-4">
      <div className="gl gl-standing">
        <div className="gl-standing-head">
          <Image src={BARCA_CREST_URL} alt={t("common.barca")} width={64} height={64} unoptimized />
          <div className="gl-figures">
            <div>
              <span className="gl-figure">{barca.rank}</span>
              <span className="gl-figure-label">{t("table.position")}</span>
            </div>
            <div>
              <span className="gl-figure">{barca.points}</span>
              <span className="gl-figure-label">{t("table.points")}</span>
            </div>
          </div>
        </div>
        {rival && (
          <p className="gl-gap">
            {rival.logoUrl && (
              <Image src={rival.logoUrl} alt="" width={24} height={24} unoptimized />
            )}
            <bdi>{displayTeam(rival.name, language)}</bdi>
            <span>·</span>
            <span>{gapText}</span>
          </p>
        )}
        <dl className="gl-mini">
          {record.map(({ label, value }) => (
            <div key={label}>
              <dt>{t(label)}</dt>
              <dd>
                <strong dir="ltr">{value}</strong>
              </dd>
            </div>
          ))}
        </dl>
        {barca.form && (
          <div className="gl-form">
            <span>{t("table.form")}</span>
            <FormPips form={barca.form} />
          </div>
        )}
      </div>
      {next?.opponent && (
        <Link
          href={`/matches/${next.id}`}
          className="gl gl-next-row"
          aria-label={describeMatch(next, language)}
        >
          {next.opponent.logoUrl && (
            <Image src={next.opponent.logoUrl} alt="" width={36} height={36} unoptimized />
          )}
          <span>
            <span className="gl-kicker">{t(next.status === "live" ? "room.kicker" : "home.nextMatch")}</span>
            <strong dir="auto">{displayTeam(next.opponent.name, language)}</strong>
            {formatKickoff(next.kickoffAt, language)} · {t(next.isHome ? "match.home" : "match.away")}
          </span>
        </Link>
      )}
    </div>
  );
}
