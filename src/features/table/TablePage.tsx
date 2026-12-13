import Link from "next/link";
import { connection } from "next/server";
import "@/components/glass.css";
import { PhotoBackdrop } from "@/components/PhotoBackdrop";
import { SEASON_SIM_MONTHS } from "@/config/football";
import { BACKDROPS } from "@/config/moments";
import { T } from "@/i18n/language";
import { LeagueTable } from "../home/LeagueTable";
import { getSeasonData } from "../season/get-season-data";
import { SeasonInNumbers } from "../stats/SeasonInNumbers";
import { StandingSummary } from "./StandingSummary";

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
    <>
      <div className="gl-stage">
        <PhotoBackdrop moment={BACKDROPS.page.table} priority />
        <LeagueTable
          table={table}
          matches={matches}
          summary={<StandingSummary table={table} next={nextLeagueMatch} />}
        />
        {offerSimulator && (
          <div className="page-gutter mt-6">
            <Link href="/season" className="gl-button">
              <T k="table.playOut" /> <T k="arrow.forward" />
            </Link>
          </div>
        )}
      </div>
      {/* The season numbers stay on paper, below the night. */}
      <div className="gl-paper">
        <SeasonInNumbers matches={matches} barca={table.find((row) => row.isBarca) ?? null} />
      </div>
    </>
  );
}
