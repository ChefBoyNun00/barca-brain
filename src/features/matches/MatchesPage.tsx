import { connection } from "next/server";
import { PageHeader } from "@/components/PageHeader";
import { BACKDROPS } from "@/config/moments";
import { T } from "@/i18n/language";
import { getSeasonData } from "../season/get-season-data";
import { getLastPlayedIndex, getNextMatchIndex } from "../home/season-story";
import { NextMatchCard } from "../home/NextMatchCard";
import { LiveRefresh } from "../live/LiveRefresh";
import { LiveScore } from "../live/LiveScore";
import { hasMatchToWatch } from "../live/watch-window";
import { MatchBoard } from "./MatchBoard";
import { ResultCard } from "./ResultCard";
import { lastResult } from "./views";

/** Runs per request, so results and the next match are always current. */
export async function MatchesPage() {
  await connection();
  const { matches } = await getSeasonData();
  const now = new Date();
  const liveIndex = matches.findIndex((match) => match.status === "live");
  const nextIndex = liveIndex >= 0 ? liveIndex : getNextMatchIndex(matches, now);
  const next = matches[nextIndex] ?? null;
  const featured = next ?? matches[getLastPlayedIndex(matches)] ?? matches.at(-1);
  // Beside a match still to come, the latest result: the two things a fan opens this page for.
  const last = next && next.status === "scheduled" ? lastResult(matches) : null;

  return (
    <div className="ov-page">
      {hasMatchToWatch(matches, now) && <LiveRefresh shown={matches.find((match) => match.live)?.live?.updatedAt} />}
      <PageHeader moment={BACKDROPS.page.matches} title={<T k="matches.title" />} />
      <div className="ov-wrap ov-page-body">
        {!featured ? (
          <p className="section-note">
            <T k="matches.empty" />
          </p>
        ) : (
          <div className="ov-grid">
            <div className="ov-col">
              {/* A match still to come gets the same card as on home; a live or past one shows its score. */}
              {next?.live ? (
                <LiveScore match={next} linked />
              ) : next && next.status === "scheduled" ? (
                <>
                  <NextMatchCard match={next} now={now} />
                  {last && <ResultCard match={last} />}
                </>
              ) : (
                <ResultCard match={featured} />
              )}
            </div>
            <div className="ov-col">
              <section className="ov-card ov-board">
                <MatchBoard matches={matches} nextMatchId={next?.id ?? null} />
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
