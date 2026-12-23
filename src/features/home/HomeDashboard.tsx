import Link from "next/link";
import { connection } from "next/server";
import { CURRENT_SEASON } from "@/config/football";
import { HOME_NEWS_STORIES } from "@/config/news";
import { ByLanguage, T } from "@/i18n/language";
import { PhotoBackdrop } from "@/components/PhotoBackdrop";
import { BACKDROPS } from "@/config/moments";
import { getNewsData } from "../news/get-news-data";
import { ReaderCard } from "../news/ReaderCard";
import { orderForReader, type NewsStory } from "../news/stories";
import { LiveRefresh } from "../live/LiveRefresh";
import { hasMatchToWatch } from "../live/watch-window";
import { HomeCard } from "./HomeCard";
import { HomeFooter } from "./HomeFooter";
import { HomeHero } from "./HomeHero";
import { getMatchdayState } from "./matchday";
import { NextMatchCard } from "./NextMatchCard";
import { RecentForm } from "./RecentForm";
import { TableSnapshot } from "./TableSnapshot";
import { TopScorers } from "./TopScorers";
import { getHomeData, getHomeSquad } from "./get-home-data";
import { getNextMatchIndex, summariseSeason } from "./season-story";

/** The news is a nice-to-have on home: if it fails to load, home still shows without it. */
async function loadHeadlines(now: Date) {
  try {
    const news = await getNewsData("world");
    return {
      en: orderForReader(news.world, now, HOME_NEWS_STORIES),
      he: orderForReader(news.worldInHebrew, now, HOME_NEWS_STORIES, "he"),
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
 * Home answers four questions and stops: where do Barça stand, when is the next match, what's
 * the news today, and what is this club. Everything else is one tap away in the header.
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

  const newsSection = (stories: NewsStory[]) =>
    headlines && stories.length > 0 ? (
      <HomeCard
        id="home-news"
        title={<T k="home.newsTitle" />}
        more={{ href: "/news", label: "home.allNews" }}
        className="ov-news"
      >
        <ol className="rd-row" data-size={stories.length}>
          {stories.map((story) => (
            <ReaderCard key={story.id} story={story} squad={headlines.squad} now={now} />
          ))}
        </ol>
      </HomeCard>
    ) : null;

  const nextMatch = matches[getNextMatchIndex(matches, now)];
  return (
    <div className="ov-page">
      {hasMatchToWatch(matches, now) && <LiveRefresh shown={matches.find((match) => match.live)?.live?.updatedAt} />}
      <HomeHero
        season={CURRENT_SEASON}
        summary={summariseSeason(matches)}
        total={matches.length}
        standing={standing}
        matchday={getMatchdayState(matches, now)}
        now={now}
      />

      {/* One column of cards on a phone, two side by side on a wide screen. */}
      <div className="ov-wrap ov-grid">
        <div className="ov-col">
          {nextMatch && <NextMatchCard match={nextMatch} now={now} />}
          <RecentForm matches={matches} />
          <TableSnapshot table={table} competition={standing?.competition ?? null} />
          <TopScorers squad={squad} />
        </div>
        <div className="ov-col">
          {headlines && (
            <ByLanguage en={newsSection(headlines.en)} he={newsSection(headlines.he)} />
          )}

          {/* One quiet door into the club's story. */}
          <Link href="/club" className="ov-card ov-club">
            <PhotoBackdrop moment={BACKDROPS.home.motto} />
            <span className="ov-club-inner">
              <span className="ov-club-line" lang="ca" dir="ltr">
                <T k="motto.line" />
              </span>
              <span className="ov-club-cta">
                <T k="motto.cta" /> <T k="arrow.forward" />
              </span>
            </span>
          </Link>
        </div>
      </div>

      <HomeFooter lastUpdatedAt={lastUpdatedAt} now={now} />
    </div>
  );
}
