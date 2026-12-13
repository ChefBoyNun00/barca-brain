import Image from "next/image";
import type { ReactNode } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { NEWS_DECK_STORIES } from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import type { Language } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { NewsBoard } from "./NewsBoard";
import { NewCount } from "./NewMarks";
import { Stand } from "./Stand";
import { StoryFacts } from "./StoryFacts";
import { StoryLink } from "./StoryLink";
import { isolate, PosterPicture } from "./StoryPicture";
import { StoryHeadline, StoryStandfirst } from "./StoryText";
import {
  brokeAt,
  headlineOf,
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

type StoryProps = { story: NewsStory; squad: SquadPlayer[]; now: Date };

/** A headline not yet translated says which language it is in, so it is read aloud right. */
const langOf = (story: NewsStory) => (isUntranslated(story) ? story.lead.language : undefined);

/**
 * The news page: the biggest stories as cards to swipe, the two cities' own headlines as one of
 * them, then everything else in a short list.
 */
// TODO(debt): Ticker, Faces, TwoCities and their styles in news.css are no longer shown — kept while Daniel tries the new layout — delete them once he keeps it.
export function NewsFront({ stories, language, squad, table, now, first, brief }: FrontProps) {
  const [lead, ...rest] = stories;
  if (!lead) return null;
  const cities = twoCitiesOf(rest, language) ?? twoCitiesOf([lead], language);
  const madridCrest = table.find((row) => row.name === MADRID_CLUB)?.logoUrl ?? null;
  return (
    <NewsBoard
      stories={stories.map((story, index) => ({
        id: story.id,
        topic: topicOf(story),
        headline: headlineOf(story),
        card: <Card story={story} squad={squad} now={now} priority={index === 0} />,
        row: <Row story={story} squad={squad} now={now} />,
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
      deckSize={NEWS_DECK_STORIES}
      first={first}
    >
      <NewCount times={stories.map(brokeAt)} />
      {brief}
    </NewsBoard>
  );
}

/** One swipe card: the whole photo, the headline, two lines of what happened, and who reports it. */
function Card({ story, squad, now, priority }: StoryProps & { priority: boolean }) {
  return (
    <StoryLink story={story} className="nd-card">
      <div className="nd-picture">
        <PosterPicture story={story} squad={squad} priority={priority} />
      </div>
      <div className="nd-words">
        <h2 className="nd-title" dir="auto" lang={langOf(story)}>
          <StoryHeadline story={story} />
        </h2>
        {standfirstOf(story) && (
          <p className="nd-summary" dir="auto">
            <StoryStandfirst story={story} />
          </p>
        )}
        <div className="nd-foot">
          {story.outletCount > 1 && <Stand story={story} />}
          <StoryFacts story={story} now={now} />
        </div>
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

export function Row({ story, squad, now }: StoryProps) {
  return (
    <li className="nf-row">
      <StoryLink story={story} className="nf-row-link">
        <div className="nf-row-words">
          <h3 className="nf-row-title" dir="auto" lang={langOf(story)}>
            <StoryHeadline story={story} />
          </h3>
          <StoryFacts story={story} now={now} />
        </div>
        <div className="nf-row-picture">
          <PosterPicture story={story} squad={squad} />
        </div>
      </StoryLink>
    </li>
  );
}
