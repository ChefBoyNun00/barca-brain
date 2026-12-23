import { Fragment } from "react";
import type { SquadPlayer } from "@/domain/home";
import type { NewsCertainty } from "@/domain/news";
import { T } from "@/i18n/language";
import { OutletPhoto } from "./OutletPhoto";
import { CERTAINTY_LABELS } from "./StoryCard";
import { StoryAge } from "./StoryAge";
import { StoryArt } from "./StoryArt";
import { StoryLink } from "./StoryLink";
import { isolate } from "./StoryPicture";
import { StoryHeadline, StoryStandfirst } from "./StoryText";
import { certaintyOf, isUntranslated, photoOf, standfirstOf, topicOf, type NewsStory } from "./stories";

// The story card on the home page, and its parts, which home's top story (TopStory.tsx) shares.
// The news page itself is NewsFront.tsx.

/** The labels worth a word on a card. "Reported" and "news" are most stories, so they say nothing. */
const LABELLED: readonly NewsCertainty[] = ["official", "rumour", "opinion"];

/** "Transfers · Rumour": what the story is about and, when it matters, how solid it is. */
export function StoryLabel({ story }: { story: NewsStory }) {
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

/** "24 outlets · 2h ago", or the outlet's name when there is only one. */
export function StoryMeta({ story, now }: { story: NewsStory; now: Date }) {
  return (
    <p className="rd-meta">
      {story.outletCount > 1 ? (
        <T k="news.outlets" vars={{ count: story.outletCount }} />
      ) : (
        isolate(story.outlets[0] ?? "")
      )}
      <span aria-hidden="true"> · </span>
      <StoryAge date={story.latestAt} now={now} />
    </p>
  );
}

export function Picture({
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
