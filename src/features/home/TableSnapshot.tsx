"use client";

import Image from "next/image";
import type { LeagueRow } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { formatSigned } from "@/i18n/numbers";
import { displayCompetition, displayTeam } from "./format";
import { HomeCard } from "./HomeCard";

const ROWS = 7;

/** The seven rows around Barça (the top seven while they lead), with a link to the full table. */
export function TableSnapshot({ table, competition }: { table: LeagueRow[]; competition: string | null }) {
  const t = useT();
  const language = useLanguage();
  const barcaIndex = table.findIndex((row) => row.isBarca);
  if (table.length === 0 || barcaIndex === -1) return null;
  const start = Math.max(0, Math.min(barcaIndex - 3, table.length - ROWS));
  const rows = table.slice(start, start + ROWS);

  return (
    <HomeCard
      id="ov-table"
      title={t("table.title")}
      aside={competition ? displayCompetition(competition, language) : undefined}
      more={{ href: "/table", label: "nav.table" }}
    >
      <table className="ht">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col" className="ht-team">
              {t("table.team")}
            </th>
            <th scope="col">{t("table.played")}</th>
            <th scope="col">{t("table.difference")}</th>
            <th scope="col">{t("table.points")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.teamId} data-barca={row.isBarca || undefined}>
              <td>{row.rank}</td>
              <td className="ht-team">
                <span className="ht-club">
                  {row.logoUrl && <Image src={row.logoUrl} alt="" width={20} height={20} unoptimized />}
                  <bdi>{row.isBarca ? t("common.barca") : displayTeam(row.name, language)}</bdi>
                </span>
              </td>
              <td>{row.played ?? "–"}</td>
              <td dir="ltr">
                {row.goalsFor === null || row.goalsAgainst === null
                  ? "–"
                  : formatSigned(row.goalsFor - row.goalsAgainst)}
              </td>
              <td className="ht-points">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </HomeCard>
  );
}
