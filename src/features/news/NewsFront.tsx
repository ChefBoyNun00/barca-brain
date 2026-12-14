import Image from "next/image";
import type { ReactNode } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import {
  NEWS_LATEST_MIN_STORIES,
  NEWS_LEAD_KEY_POINTS,
  NEWS_SECTION_MIN_STORIES,
  NEWS_SECTION_STORIES,
  NEWS_TOP_STORIES,
} from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import type { Language } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { NewsBoard } from "./NewsBoard";
import { NewCount } from "./NewMarks";
import { MatchCrests } from "./StoryBadges";
import { StoryFacts } from "./StoryFacts";
import { StoryLink } from "./StoryLink";
import { isolate, PosterPicture } from "./StoryPicture";
import { StoryHeadline, StoryKeyPoints, StoryStandfirst } from "./StoryText";
import {
  brokeAt,
  isUntranslated,
  keepScores,
  standfirstOf,
  topicOf,
  twoCitiesOf,
  type CityTake,
  type NewsStory,
} from "./stories";

/** Real Madrid as the league table names it: the crest for Madrid's side comes from there. */
const MADRID_CLUB = "Real Madrid";

type FrontProps = {
  /** Already ranked, most important first. */
  stories: NewsStory[];
  language: Language;
  squad: SquadPlayer[];
  table: LeagueRow[];
  now: Date;
  /** How many show before "More stories". */
  first: number;
  /** The day in a few lines, shown above the deck. */
  brief?: ReactNode;
};

type StoryProps = { story: NewsStory; now: Date };

/** A headline not yet translated says which language it is in, so it is read aloud right. */
const langOf = (story: NewsStory) => (isUntranslated(story) ? story.lead.language : undefined);

/**
 * The news front, after FotMob and The Athletic: the lead story large, a numbered list of the next
 * biggest, a card per topic, the two cities' own headlines as a card of their own, then "Latest".
 */
// TODO(debt): Ticker, Faces, TwoCities and the swipe-deck styles are no longer shown, and the `squad` prop is no longer read here — kept while Daniel tries the new layout — once he keeps it, delete those (not the .nd-card, .nd-cities or .ns-key-facts base rules: news-fm.css restyles them).
export function NewsFront({ stories, language, table, now, first, brief }: FrontProps) {
  const [lead, ...rest] = stories;
  if (!lead) return null;
  const cities = twoCitiesOf(rest, language) ?? twoCitiesOf([lead], language);
  const madridCrest = table.find((row) => row.name === MADRID_CLUB)?.logoUrl ?? null;
  return (
    <NewsBoard
      stories={stories.map((story, index) => ({
        id: story.id,
        topic: topicOf(story),
        hero: <Hero story={story} table={table} now={now} priority={index === 0} />,
        feature: <Feature story={story} table={table} now={now} />,
        row: <Row story={story} now={now} />,
      }))}
      extra={
        cities ? {
          topic: topicOf(cities.story),
          card: (
            <StoryLink story={cities.story} className="nd-card nd-cities">
              <h2 className="nd-cities-title">
                <T k="news.twoCities" />
              </h2>
              <City city="barcelona" take={cities.barcelona} crestUrl={BARCA_CREST_URL} />
              <City city="madrid" take={cities.madrid} crestUrl={madridCrest} />
            </StoryLink>
          ),
        } : undefined
      }
      limits={{
        top: NEWS_TOP_STORIES,
        sectionMin: NEWS_SECTION_MIN_STORIES,
        sectionSize: NEWS_SECTION_STORIES,
        first,
        latestMin: NEWS_LATEST_MIN_STORIES,
      }}
    >
      <NewCount times={stories.map(brokeAt)} />
      {brief}
    </NewsBoard>
  );
}

/** The lead: the photo across the card, then the headline, two lines of what happened, and the facts. */
function Hero({ story, table, now, priority }: StoryProps & { table: LeagueRow[]; priority: boolean }) {
  return (
    <StoryLink story={story} className="fm-hero">
      <div className="fm-hero-picture">
        <PosterPicture story={story} priority={priority} />
        <MatchCrests story={story} table={table} />
      </div>
      <div className="fm-hero-words">
        <h2 className="fm-hero-title" dir="auto" lang={langOf(story)}>
          <StoryHeadline story={story} />
        </h2>
        {standfirstOf(story) && (
          <p className="fm-hero-summary" dir="auto">
            <StoryStandfirst story={story} />
          </p>
        )}
        {story.writeup && <StoryKeyPoints writeup={story.writeup} max={NEWS_LEAD_KEY_POINTS} />}
        <StoryFacts story={story} now={now} />
      </div>
    </StoryLink>
  );
}

/** The big story at the top of a topic section: the photo, then the headline under it. */
function Feature({ story, table, now }: StoryProps & { table: LeagueRow[] }) {
  return (
    <StoryLink story={story} className="fm-feature">
      <div className="fm-feature-picture">
        <PosterPicture story={story} />
        <MatchCrests story={story} table={table} />
      </div>
      <div className="fm-feature-words">
        <h3 className="fm-feature-title" dir="auto" lang={langOf(story)}>
          <StoryHeadline story={story} />
        </h3>
        <StoryFacts story={story} now={now} />
      </div>
    </StoryLink>
  );
}

function City({ city, take, crestUrl }: { city: "barcelona" | "madrid"; take: CityTake; crestUrl: string | null }) {
  return (
    <div className="nd-city" data-city={city}>
      <blockquote lang={take.language} dir="auto">
        {keepScores(take.headline)}
      </blockquote>
      <p>
        {crestUrl && <Image src={crestUrl} alt="" width={24} height={24} unoptimized />}
        <span>
          {isolate(take.outlet)}, <T k={`news.${city}`} />
        </span>
      </p>
    </div>
  );
}

/** One story in a list: the headline and its facts, the picture small at the end of the line. */
export function Row({ story, now }: StoryProps) {
  return (
    <li className="fm-row">
      <StoryLink story={story} className="fm-row-link">
        <div className="fm-row-words">
          <h3 className="fm-row-title" dir="auto" lang={langOf(story)}>
            <StoryHeadline story={story} />
          </h3>
          <StoryFacts story={story} now={now} />
        </div>
        <div className="fm-row-picture">
          <PosterPicture story={story} />
        </div>
      </StoryLink>
    </li>
  );
}
