import { connection } from "next/server";
import { HOME_UPCOMING_LIMIT } from "@/config/display";
import { CURRENT_SEASON } from "@/config/football";
import { ByLanguage, T } from "@/i18n/language";
import { BACKDROPS } from "@/config/moments";
import { getNewsData } from "../news/get-news-data";
import { ReaderCard } from "../news/ReaderCard";
import { LiveRefresh } from "../live/LiveRefresh";
import { hasMatchToWatch } from "../live/watch-window";
import { ClubMoments } from "./ClubMoments";
import { HomeCard } from "./HomeCard";
import { HomeFooter } from "./HomeFooter";
import { HomeHero } from "./HomeHero";
import { getMatchdayState } from "./matchday";
import { NextMatchCard } from "./NextMatchCard";
import { SeasonCard } from "./SeasonCard";
import { TableSnapshot } from "./TableSnapshot";
import { TopScorers } from "./TopScorers";
import { TopStory } from "./TopStory";
import { getHomeData, getHomeSquad } from "./get-home-data";
import { getNextMatchIndex, summariseSeason } from "./season-story";
import { pickHomeNews, type HomeNews } from "./top-story";
import { matchesAfterNext } from "./upcoming";
import { UpcomingMatches } from "./UpcomingMatches";
import "./home.css";

/** The news is a nice-to-have on home: if it fails to load, home still shows without it. */
async function loadHeadlines(now: Date) {
  try {
    const news = await getNewsData();
    return {
      en: pickHomeNews(news.world, now, "en"),
      he: pickHomeNews(news.world, now, "he"),
      squad: news.squad,
    };
  } catch (error) {
    console.error("home: could not load the headlines", error);
    return null;
  }
}

/** The scorers card is a nice-to-have too: without the squad, home shows without it. */
async function loadSquad() {
  try {
    return await getHomeSquad();
  } catch (error) {
    console.error("home: could not load the squad", error);
    return [];
  }
}

/**
 * Home answers six questions and stops: where do Barça stand, when is the next match, what is
 * today's big story, how is the season going, who comes after that, and what is this club. The rest is one tap away.
 * Runs per request, so the page always reads the latest ingested data.
 */
export async function HomeDashboard() {
  await connection();
  // Both at once: the headlines never hold up the scores, or the other way round.
  const [{ now, matches, standing, table, lastUpdatedAt }, headlines, squad] = await Promise.all([
    getHomeData(),
    loadHeadlines(new Date()),
    loadSquad(),
  ]);

  if (matches.length === 0) {
    return (
      <section className="page-gutter py-24 text-center">
        <h1 className="display-title">
          <T k="home.empty" />
        </h1>
        <p className="mt-4">
          <T k="home.emptyNote" />
        </p>
      </section>
    );
  }

  const topStory = ({ top }: HomeNews) =>
    headlines && top ? <TopStory story={top} squad={headlines.squad} now={now} /> : null;

  const newsSection = ({ rest }: HomeNews) =>
    headlines && rest.length > 0 ? (
      <HomeCard
        id="home-news"
        title={<T k="home.newsTitle" />}
        more={{ href: "/news", label: "home.allNews" }}
        className="hn"
      >
        <ol className="hn-list">
          {rest.map((story) => (
            <ReaderCard key={story.id} story={story} squad={headlines.squad} now={now} />
          ))}
        </ol>
      </HomeCard>
    ) : null;

  const nextMatch = matches[getNextMatchIndex(matches, now)];
  const summary = summariseSeason(matches);
  return (
    <div className="ov-page home">
      {hasMatchToWatch(matches, now) && <LiveRefresh shown={matches.find((match) => match.live)?.live?.updatedAt} />}
      <HomeHero
        season={CURRENT_SEASON}
        matches={matches}
        summary={summary}
        standing={standing}
        matchday={getMatchdayState(matches, now)}
        now={now}
      >
        {nextMatch && <NextMatchCard match={nextMatch} now={now} plain />}
      </HomeHero>

      <div className="ov-wrap home-body">
        {headlines && <ByLanguage en={topStory(headlines.en)} he={topStory(headlines.he)} />}
        <SeasonCard matches={matches} summary={summary} standing={standing} />
      </div>

      <UpcomingMatches matches={matchesAfterNext(matches, now, HOME_UPCOMING_LIMIT)} />

      <div className="ov-wrap home-body">
        {/* One column of cards on a phone. On a wide screen the news leads and the table and the
            scorers stand beside it; if either side has nothing to show, the other takes the row. */}
        <div className="home-main">
          <div className="home-news-side">
            {headlines && (
              <ByLanguage en={newsSection(headlines.en)} he={newsSection(headlines.he)} />
            )}
          </div>
          <div className="home-table-side">
            <TableSnapshot table={table} competition={standing?.competition ?? null} />
            <TopScorers squad={squad} />
          </div>
        </div>
      </div>

      <ClubMoments moments={BACKDROPS.home.wall} />

      <HomeFooter lastUpdatedAt={lastUpdatedAt} now={now} />
    </div>
  );
}
