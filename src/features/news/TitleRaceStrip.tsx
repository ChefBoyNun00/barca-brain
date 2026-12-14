"use client";

import Image from "next/image";
import Link from "next/link";
import { BARCA_CREST_URL } from "@/config/display";
import type { LeagueRow } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { FormPips } from "../home/FormPips";
import { displayTeam } from "../home/format";
import { titleRaceOf } from "./title-race";

/**
 * Barça in the league, above the news, as FotMob puts the table beside its stories: the place,
 * the gap to the club that matters, and the last results. One tap opens the full table.
 */
export function TitleRaceStrip({ table }: { table: LeagueRow[] }) {
  const t = useT();
  const language = useLanguage();
  const race = titleRaceOf(table);
  if (!race) return null;
  const opponent = displayTeam(race.rival.name, language);
  const line = race.leading
    ? race.gap === 0
      ? t("insights.table.topLevel", { opponent })
      : t("insights.table.top", { gap: race.gap, opponent })
    : race.gap === 0
      ? t("insights.table.chasingLevel", { rank: race.barca.rank, opponent })
      : t("insights.table.chasing", { rank: race.barca.rank, gap: race.gap, opponent });

  return (
    <Link href="/table" className="fm-race">
      <span className="fm-race-rank" aria-hidden="true">
        {race.barca.rank}
      </span>
      <span className="fm-race-crests" aria-hidden="true">
        <Image src={BARCA_CREST_URL} alt="" width={28} height={28} unoptimized />
        {race.rival.logoUrl && <Image src={race.rival.logoUrl} alt="" width={28} height={28} unoptimized />}
      </span>
      <span className="fm-race-line">
        <span className="fm-race-text">{line}</span>
        <span className="fm-race-points" aria-hidden="true">
          <bdi>{race.barca.points}</bdi> – <bdi>{race.rival.points}</bdi> {t("table.points")}
        </span>
      </span>
      <FormPips form={race.barca.form} />
    </Link>
  );
}
