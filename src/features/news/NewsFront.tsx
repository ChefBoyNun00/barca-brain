import Image from "next/image";
import type { ReactNode } from "react";
import {
  NEWS_BREAKING_HOURS,
  NEWS_FACES_LIMIT,
  NEWS_FACES_MIN,
  NEWS_TICKER_STORIES,
  NEWS_TOP_STORIES,
} from "@/config/news";
import type { LeagueRow, SquadPlayer } from "@/domain/home";
import type { Language } from "@/i18n/dictionary";
import { T } from "@/i18n/language";
import { Faces } from "./Faces";
import { MoreStories } from "./MoreStories";
import { NewCount } from "./NewMarks";
import { Stand } from "./Stand";
import { StoryFacts } from "./StoryFacts";
import { StoryLink } from "./StoryLink";
import { PosterPicture, StagePicture } from "./StoryPicture";
import { StoryHeadline, StoryStandfirst } from "./StoryText";
import { Ticker } from "./Ticker";
import { TwoCities } from "./TwoCities";
import {
  brokeAt,
  facesOf,
  hasPicture,
  isBreaking,
  isUntranslated,
  photoOf,
  rivalsIn,
  standfirstOf,
  twoCitiesOf,
  type NewsStory,
} from "./stories";

type FrontProps = {
  /** Already ranked, most important first. */
  stories: NewsStory[];
  language: Language;
  squad: SquadPlayer[];
  table: LeagueRow[];
  now: Date;
  /** How many show before "More stories". */
  first: number;
  /** The day in a few lines, shown under the top stories. */
  brief?: ReactNode;
  /** What runs down the side beside the rows (the league table); under them on a phone. */
  aside?: ReactNode;
};

type StoryProps = { story: NewsStory; squad: SquadPlayer[]; table: LeagueRow[]; now: Date };

/** A headline not yet translated says which language it is in, so it is read aloud right. */
const langOf = (story: NewsStory) => (isUntranslated(story) ? story.lead.language : undefined);

/** The first poster is mostly photo, so it goes to the first of the top stories that has one. */
function posterOrder(stories: NewsStory[]): NewsStory[] {
  const withPhoto = stories.find(photoOf);
  return withPhoto ? [withPhoto, ...stories.filter((story) => story !== withPhoto)] : stories;
}

/**
 * The news as a matchday front: the lead story under the floodlights, the newest headlines running
 * along the touchline, the top stories as posters, the day's rivalry in two cities' own headlines,
 * the players in it by face, then everything else with the league table beside it.
 */
export function NewsFront({ stories, language, squad, table, now, first, brief, aside }: FrontProps) {
  const [lead, ...rest] = stories;
  if (!lead) return null;
  const posters = posterOrder(rest.slice(0, NEWS_TOP_STORIES));
  const rows = rest.slice(NEWS_TOP_STORIES, first - 1);
  const more = rest.slice(first - 1);
  const newest = [...stories].sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime());
  const cities = twoCitiesOf(rest, language) ?? twoCitiesOf([lead], language);
  const faces = facesOf(stories, squad, NEWS_FACES_LIMIT);
  const shared = { squad, table, now };
  return (
    <div className="nf">
      <Cover story={lead} {...shared}>
        <NewCount times={stories.map(brokeAt)} />
      </Cover>
      <Ticker
        stories={newest.slice(0, NEWS_TICKER_STORIES)}
        now={now}
        breaking={newest.some((story) => isBreaking(story, now, NEWS_BREAKING_HOURS))}
      />
      {posters.length > 0 && (
        <section className="nf-top" aria-labelledby="nf-top-title">
          <div className="nf-section-head">
            <h2 id="nf-top-title" className="nf-section-title">
              <T k="news.topStories" />
            </h2>
          </div>
          <ol className="nf-posters" data-count={posters.length}>
            {posters.map((story) => (
              <Poster key={story.id} story={story} {...shared} />
            ))}
          </ol>
        </section>
      )}
      {brief}
      {cities && <TwoCities {...cities} table={table} />}
      {faces.length >= NEWS_FACES_MIN && <Faces faces={faces} />}
      <div className="nf-rest">
        {rows.length > 0 && (
          <section aria-labelledby="nf-rows-title">
            <div className="nf-section-head">
              <h2 id="nf-rows-title" className="nf-section-title">
                <T k="news.everything" />
              </h2>
            </div>
            <Rows stories={rows} {...shared} />
            <MoreStories count={more.length}>
              <Rows stories={more} {...shared} />
            </MoreStories>
          </section>
        )}
        {aside}
      </div>
    </div>
  );
}

/** The lead story over its own photo, edge to edge. */
function Cover({ story, squad, now, children }: StoryProps & { children?: ReactNode }) {
  return (
    <article className="nf-cover" data-surface="dark">
      <StoryLink story={story} className="nf-cover-link">
        <div className="nf-lights">
          <StagePicture story={story} squad={squad} />
        </div>
        <div className="nf-cover-words">
          <h2 className="nf-cover-title" dir="auto" lang={langOf(story)}>
            <StoryHeadline story={story} />
          </h2>
          {standfirstOf(story) && (
            <p className="nf-cover-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          <div className="nf-cover-foot">
            <div>
              {story.outletCount > 1 && <Stand story={story} />}
              <StoryFacts story={story} now={now} />
            </div>
            <span className="nf-read">
              <T k="news.readStory" /> <T k="arrow.forward" />
            </span>
          </div>
        </div>
      </StoryLink>
      {children}
    </article>
  );
}

/** A top story: its photo fills the poster and the headline stands on it. */
function Poster({ story, squad, table, now }: StoryProps) {
  const [rival] = rivalsIn(story, table);
  const plain = !hasPicture(story, squad);
  return (
    <li className="nf-poster" data-plain={plain || undefined}>
      <StoryLink story={story} className="nf-poster-link">
        <div className="nf-poster-picture">
          <PosterPicture story={story} squad={squad} crestUrl={rival?.logoUrl} />
        </div>
        {rival?.logoUrl && !plain && <Crest url={rival.logoUrl} />}
        <div className="nf-poster-words">
          <h3 className="nf-poster-title" dir="auto" lang={langOf(story)}>
            <StoryHeadline story={story} />
          </h3>
          <StoryFacts story={story} now={now} />
          {story.outletCount > 1 && <Stand story={story} />}
        </div>
      </StoryLink>
    </li>
  );
}

const Crest = ({ url }: { url: string }) => (
  <Image className="nf-crest" src={url} alt="" width={56} height={56} unoptimized />
);

/** Everything else: headline first, a picture only where there is a real one. */
function Rows({ stories, squad, table, now }: Omit<StoryProps, "story"> & { stories: NewsStory[] }) {
  return (
    <ol className="nf-rows">
      {stories.map((story) => (
        <Row key={story.id} story={story} squad={squad} table={table} now={now} />
      ))}
    </ol>
  );
}

export function Row({ story, squad, table, now }: StoryProps) {
  const [rival] = rivalsIn(story, table);
  return (
    <li className="nf-row">
      <StoryLink story={story} className="nf-row-link">
        <div className="nf-row-words">
          <h3 className="nf-row-title" dir="auto" lang={langOf(story)}>
            <StoryHeadline story={story} />
          </h3>
          <StoryFacts story={story} now={now} />
        </div>
        {hasPicture(story, squad) ? (
          <div className="nf-row-picture">
            <PosterPicture story={story} squad={squad} />
          </div>
        ) : (
          rival?.logoUrl && (
            <div className="nf-row-crest">
              <Crest url={rival.logoUrl} />
            </div>
          )
        )}
      </StoryLink>
    </li>
  );
}
