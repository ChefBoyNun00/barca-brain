import Link from "next/link";
import { connection } from "next/server";
import { PageHeader } from "@/components/PageHeader";
import { SEASON_SIM_MONTHS } from "@/config/football";
import { BACKDROPS } from "@/config/moments";
import { T } from "@/i18n/language";
import { LeagueTable } from "../home/LeagueTable";
import { NextMatchCard } from "../home/NextMatchCard";
import { ResultCard } from "../matches/ResultCard";
import { getSeasonData } from "../season/get-season-data";
import { SeasonInNumbers } from "../stats/SeasonInNumbers";
import { StandingSummary } from "./StandingSummary";
import "./table.css";

/** Runs per request, so the table is as fresh as the last daily update. */
export async function TablePage() {
  await connection();
  const { matches, table } = await getSeasonData();
  // The simulator is only worth offering in the run-in; earlier, too much is still open.
  const offerSimulator = SEASON_SIM_MONTHS.includes(new Date().getUTCMonth() + 1);
  const now = new Date();
  const nextLeagueMatch =
    matches.find((match) => match.isLeague && match.status === "live") ??
    matches.find(
      (match) => match.isLeague && match.status === "scheduled" && match.kickoffAt >= now,
    ) ??
    null;
  return (
    <div className="ov-page">
      <PageHeader moment={BACKDROPS.page.table} title={<T k="table.title" />} />
      <div className="ov-wrap ov-page-body tp">
        <StandingSummary table={table} />
        <LeagueTable table={table} matches={matches} bare />
        {/* On a phone the table comes first; a laptop has room to set this beside the standing. */}
        {nextLeagueMatch && (
          <div className="tp-next">
            {nextLeagueMatch.status === "live" ? (
              <ResultCard match={nextLeagueMatch} />
            ) : (
              <NextMatchCard match={nextLeagueMatch} now={now} />
            )}
          </div>
        )}
        {offerSimulator && (
          <Link href="/season" className="ov-btn" data-primary>
            <T k="table.playOut" /> <T k="arrow.forward" />
          </Link>
        )}
      </div>
      <SeasonInNumbers matches={matches} barca={table.find((row) => row.isBarca) ?? null} />
    </div>
  );
}
