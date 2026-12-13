import { connection } from "next/server";
import "@/components/glass.css";
import { PhotoBackdrop } from "@/components/PhotoBackdrop";
import { BACKDROPS } from "@/config/moments";
import { T } from "@/i18n/language";
import { getSeasonData } from "../season/get-season-data";
import { getLastPlayedIndex, getNextMatchIndex } from "../home/season-story";
import { MatchBoard } from "./MatchBoard";
import { NextMatches } from "./NextMatches";

const MATCHES_AFTER_NEXT = 3;

/** Runs per request, so results and the next match are always current. */
export async function MatchesPage() {
  await connection();
  const { matches } = await getSeasonData();
  const now = new Date();
  const liveIndex = matches.findIndex((match) => match.status === "live");
  const nextIndex = liveIndex >= 0 ? liveIndex : getNextMatchIndex(matches, now);
  const next = matches[nextIndex] ?? null;
  const featured = next ?? matches[getLastPlayedIndex(matches)] ?? matches.at(-1);
  const after = next
    ? matches
        .slice(nextIndex + 1)
        .filter((match) => match.status === "scheduled" && match.kickoffAt >= now)
        .slice(0, MATCHES_AFTER_NEXT)
    : [];

  return (
    <div className="gl-stage">
      <PhotoBackdrop moment={BACKDROPS.page.matches} priority />
      <div className="page-gutter">
        <h1 className="gl-title">
          <T k="matches.title" />
        </h1>
        {!featured ? (
          <p className="section-note">
            <T k="matches.empty" />
          </p>
        ) : (
          <>
            <NextMatches featured={featured} after={after} now={now} />
            <section className="gl gl-season">
              <p className="section-note">
                <T k="matches.note" />
              </p>
              <MatchBoard matches={matches} nextMatchId={next?.id ?? null} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
