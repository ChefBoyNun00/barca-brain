"use client";

import Image from "next/image";
import Link from "next/link";
import type { LeagueRow } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { FormPips } from "../home/FormPips";
import { displayTeam } from "../home/format";
import { StoryAge } from "./StoryAge";

type NewsTableProps = {
  table: LeagueRow[];
  /** When the daily update last wrote the table, so a reader can tell how fresh it is. */
  updatedAt: Date | null;
  now: Date;
};

/**
 * The league table beside the news, the way sports sites run one down the side: position, club,
 * games, points and the last five results. Barça's row is marked. The full table is one tap away.
 */
export function NewsTable({ table, updatedAt, now }: NewsTableProps) {
  const t = useT();
  const language = useLanguage();
  if (table.length === 0) return null;
  return (
    <aside className="nt" aria-labelledby="news-table-title">
      <div className="nt-head">
        <h2 id="news-table-title" className="nt-title">
          {t("news.table")}
        </h2>
        <Link href="/table" className="nt-full">
          {t("news.fullTable")} {t("arrow.forward")}
        </Link>
      </div>
      <table className="nt-table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t("table.position")}</span>
            </th>
            <th scope="col" className="nt-team">
              {t("table.team")}
            </th>
            <th scope="col">{t("table.played")}</th>
            <th scope="col">{t("table.points")}</th>
            <th scope="col" className="nt-form" title={t("news.formNote")}>
              {t("table.form")}
            </th>
          </tr>
        </thead>
        <tbody>
          {table.map((row) => (
            <tr key={row.teamId} data-barca={row.isBarca}>
              <td className="nt-rank">{row.rank}</td>
              <th scope="row" className="nt-team">
                <span>
                  {row.logoUrl ? (
                    <Image src={row.logoUrl} alt="" width={18} height={18} unoptimized />
                  ) : (
                    <span className="nt-crest-gap" aria-hidden="true" />
                  )}
                  <bdi>{displayTeam(row.name, language)}</bdi>
                </span>
              </th>
              <td>{row.played ?? "–"}</td>
              <td className="nt-points">{row.points}</td>
              <td className="nt-form">
                <FormPips form={row.form} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {updatedAt && (
        <p className="nt-updated">
          <StoryAge date={updatedAt} now={now} label="news.updated" />
        </p>
      )}
    </aside>
  );
}
