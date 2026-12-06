import { Fragment, type ReactNode } from "react";
import { NEWS_TOP_SIDE_STORIES } from "@/config/news";
import type { SquadPlayer } from "@/domain/home";
import type { NewsBriefing, NewsCertainty } from "@/domain/news";
import { T } from "@/i18n/language";
import { MoreStories } from "./MoreStories";
import { OutletPhoto } from "./OutletPhoto";
import { CERTAINTY_LABELS } from "./StoryCard";
import { StoryAge } from "./StoryAge";
import { StoryArt } from "./StoryArt";
import { StoryLink } from "./StoryLink";
import { BriefingWords, StoryHeadline, StoryStandfirst } from "./StoryText";
import {
  certaintyOf,
  hasPicture,
  isUntranslated,
  photoOf,
  standfirstOf,
  topicOf,
  type NewsStory,
} from "./stories";

type ReaderProps = {
  /** Already ranked, most important first. */
  stories: NewsStory[];
  squad: SquadPlayer[];
  now: Date;
  /** How many show before "More stories". */
  first: number;
  /** The day in a few lines, shown after the first row of stories rather than above them. */
  brief?: ReactNode;
  /** What runs down the side beside the stories (the league table); under them on a phone. */
  aside?: ReactNode;
};

/** The rows under the top block, in turn: three cards side by side, then one story wide. */
const ROW_PATTERN = [3, 1] as const;

/** How far down the wide slot may reach for a story with a photo, so order barely changes. */
const WIDE_PHOTO_REACH = 3;

/**
 * Splits the stories into rows. The wide row is mostly photo, so it takes the first story that
 * has one among the next few, rather than leave a big empty tile.
 */
function toRows(stories: NewsStory[]): NewsStory[][] {
  const left = [...stories];
  const rows: NewsStory[][] = [];
  for (let turn = 0; left.length > 0; turn++) {
    const size = ROW_PATTERN[turn % ROW_PATTERN.length]!;
    if (size === 1) {
      const withPhoto = left.slice(0, WIDE_PHOTO_REACH).findIndex((story) => photoOf(story));
      rows.push(left.splice(Math.max(withPhoto, 0), 1));
    } else {
      rows.push(left.splice(0, size));
    }
  }
  return rows;
}

function Rows({ rows, squad, now }: { rows: NewsStory[][]; squad: SquadPlayer[]; now: Date }) {
  return rows.map((row) => (
    <ol key={row[0]!.id} className="rd-row" data-size={row.length}>
      {row.map((story) => (
        <ReaderCard key={story.id} story={story} squad={squad} now={now} />
      ))}
    </ol>
  ));
}

/**
 * The news as a magazine with a cinematic cover: the lead story on a dark stage like the home
 * page's, its photo melting into the night, with three more under it. Below, white paper: rows that
 * alternate three cards and one feature with its headline on the photo, the table down the side.
 * A story with no picture never gets an empty tile: it joins the headline list under the rows.
 */
export function Reader({ stories, squad, now, first, brief, aside }: ReaderProps) {
  const [lead, ...rest] = stories;
  if (!lead) return null;
  const opening = rest.slice(0, first - 1);
  const pictured = opening.filter((story) => hasPicture(story, squad));
  const plain = opening.filter((story) => !hasPicture(story, squad));
  const beside = pictured.slice(0, NEWS_TOP_SIDE_STORIES);
  const more = rest.slice(first - 1);
  // The pattern runs on across the briefing, so the row after it is the wide one.
  const [firstRow, ...laterRows] = toRows(pictured.slice(beside.length));
  return (
    <div className="rd">
      <section className="stage" data-surface="dark">
        <LeadStory story={lead} squad={squad} now={now} />
        {beside.length > 0 && (
          <ol className="rd-side">
            {beside.map((story) => (
              <ReaderCard key={story.id} story={story} squad={squad} now={now} priority />
            ))}
          </ol>
        )}
      </section>
      <div className="rd-body">
        <div className="rd-main">
          {firstRow && (
            <>
              <h2 className="rd-section-title">
                <T k="news.latest" />
              </h2>
              <Rows rows={[firstRow]} squad={squad} now={now} />
            </>
          )}
          {brief}
          <Rows rows={laterRows} squad={squad} now={now} />
          <Headlines stories={plain} now={now} />
          <MoreStories count={more.length}>
            <Rows rows={toRows(more.filter((story) => hasPicture(story, squad)))} squad={squad} now={now} />
            <Headlines stories={more.filter((story) => !hasPicture(story, squad))} now={now} />
          </MoreStories>
        </div>
        {aside}
      </div>
    </div>
  );
}

/** Stories with no picture, as words only: label, headline, who and when. */
function Headlines({ stories, now }: { stories: NewsStory[]; now: Date }) {
  if (stories.length === 0) return null;
  return (
    <ol className="rd-headlines">
      {stories.map((story) => (
        <li key={story.id}>
          <StoryLink story={story} className="rd-card-link">
            <div className="rd-card-words">
              <StoryLabel story={story} />
              <h3 className="rd-card-title" dir="auto" lang={isUntranslated(story) ? story.lead.language : undefined}>
                <StoryHeadline story={story} />
              </h3>
              <StoryMeta story={story} now={now} />
            </div>
          </StoryLink>
        </li>
      ))}
    </ol>
  );
}

/** The labels worth a word on a card. "Reported" and "news" are most stories, so they say nothing. */
const LABELLED: readonly NewsCertainty[] = ["official", "rumour", "opinion"];

/** "Transfers · Rumour": what the story is about and, when it matters, how solid it is. */
function StoryLabel({ story }: { story: NewsStory }) {
  const firmness = certaintyOf(story);
  const certainty = firmness && LABELLED.includes(firmness) ? firmness : null;
  const topic = topicOf(story);
  // "Other" is not a topic worth naming; the label then just says how solid the story is.
  const parts = [
    topic !== "other" && (
      <span key="topic" className="rd-topic" data-topic={topic}>
        <T k={`news.${topic}`} />
      </span>
    ),
    certainty && (
      <span key="certainty" data-certainty={certainty}>
        <T k={CERTAINTY_LABELS[certainty]} />
      </span>
    ),
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <p className="rd-label">
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true"> · </span>}
          {part}
        </Fragment>
      ))}
    </p>
  );
}

/** Unicode isolates: a Hebrew outlet name ("ספורט 1") in an English line, or a Latin one in a
 *  Hebrew line, keeps its own direction and no longer reorders the numbers around it. */
const isolate = (name: string) => `⁨${name}⁩`;

/** "24 outlets · 2h ago", or the outlet's name when there is only one. */
function StoryMeta({ story, now }: { story: NewsStory; now: Date }) {
  return (
    <p className="rd-meta">
      {story.outlets.length > 1 ? (
        <T k="news.outlets" vars={{ count: story.outlets.length }} />
      ) : (
        isolate(story.outlets[0] ?? "")
      )}
      <span aria-hidden="true"> · </span>
      <StoryAge date={story.latestAt} now={now} />
    </p>
  );
}

function Picture({
  story,
  squad,
  size,
  priority = size === "hero",
}: {
  story: NewsStory;
  squad: SquadPlayer[];
  size: "hero" | "tile";
  /** Load at once rather than when scrolled near: for photos on the first screen. */
  priority?: boolean;
}) {
  const photo = photoOf(story);
  const art = <StoryArt story={story} squad={squad} size={size} />;
  if (!photo) return art;
  return (
    <OutletPhoto
      src={photo.url}
      priority={priority}
      // Every photo is the outlet's, so every photo says whose it is, small, in its corner.
      credit={<T k="news.photoBy" vars={{ outlet: isolate(photo.outlet) }} />}
      fallback={art}
    />
  );
}

function LeadStory({ story, squad, now }: { story: NewsStory; squad: SquadPlayer[]; now: Date }) {
  const untranslated = isUntranslated(story);
  return (
    <article className="rd-lead" data-topic={topicOf(story)}>
      <StoryLink story={story} className="rd-lead-link">
        <div className="stage-picture">
          <Picture story={story} squad={squad} size="hero" />
        </div>
        <div className="stage-words">
          <StoryLabel story={story} />
          <h2 className="stage-title" dir="auto" lang={untranslated ? story.lead.language : undefined}>
            <StoryHeadline story={story} />
          </h2>
          {standfirstOf(story) && (
            <p className="stage-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          <StoryMeta story={story} now={now} />
          {story.writeup && (
            <span className="rd-read">
              <T k="news.readStory" /> <T k="arrow.forward" />
            </span>
          )}
        </div>
      </StoryLink>
    </article>
  );
}

/**
 * One story as a card: photo, label, headline, who and when. The summary is there for wide rows;
 * in a row of three, and beside the lead, CSS leaves it out so the headlines carry the page.
 */
export function ReaderCard({
  story,
  squad,
  now,
  priority = false,
}: {
  story: NewsStory;
  squad: SquadPlayer[];
  now: Date;
  priority?: boolean;
}) {
  const untranslated = isUntranslated(story);
  return (
    <li className="rd-card" data-topic={topicOf(story)}>
      <StoryLink story={story} className="rd-card-link">
        <div className="rd-card-picture">
          <Picture story={story} squad={squad} size="tile" priority={priority} />
        </div>
        <div className="rd-card-words">
          <StoryLabel story={story} />
          <h3 className="rd-card-title" dir="auto" lang={untranslated ? story.lead.language : undefined}>
            <StoryHeadline story={story} />
          </h3>
          {standfirstOf(story) && (
            <p className="rd-card-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          <StoryMeta story={story} now={now} />
        </div>
      </StoryLink>
    </li>
  );
}

/** One story as a row: label, headline, a line of summary, who and when, a small photo. */
export function ReaderItem({ story, squad, now }: { story: NewsStory; squad: SquadPlayer[]; now: Date }) {
  const untranslated = isUntranslated(story);
  return (
    <li className="rd-item" data-topic={topicOf(story)}>
      <StoryLink story={story} className="rd-item-link">
        <div className="rd-item-words">
          <StoryLabel story={story} />
          <h3 className="rd-item-title" dir="auto" lang={untranslated ? story.lead.language : undefined}>
            <StoryHeadline story={story} />
          </h3>
          {standfirstOf(story) && (
            <p className="rd-item-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          <StoryMeta story={story} now={now} />
        </div>
        {hasPicture(story, squad) && (
          <div className="rd-item-picture">
            <Picture story={story} squad={squad} size="tile" />
          </div>
        )}
      </StoryLink>
    </li>
  );
}

/** The whole morning in a few lines: Claude's briefing over every story read today. */
export function InBrief({ briefing }: { briefing: NewsBriefing }) {
  return (
    <section aria-labelledby="in-brief" className="rd-brief">
      <h2 id="in-brief" className="eyebrow">
        <T k="news.inBrief" />
      </h2>
      <BriefingWords briefing={briefing} />
    </section>
  );
}
