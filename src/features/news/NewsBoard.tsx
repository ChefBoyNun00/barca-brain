"use client";

import { useEffect, useState, type ReactNode } from "react";
import { NEWS_CATEGORIES, type NewsCategory } from "@/domain/news";
import { T } from "@/i18n/language";
import { arrangeFront, type FrontLayoutLimits } from "./front-layout";
import { MoreStories } from "./MoreStories";

export type BoardStory = {
  id: string;
  topic: NewsCategory;
  /** The same story drawn on the server three ways: as the lead, as a topic card's big story, and as a row. */
  hero: ReactNode;
  feature: ReactNode;
  row: ReactNode;
};

type Topic = NewsCategory | "all";

/** Columns of the front on a wide screen (news-fm.css). */
const WIDE_COLUMNS = 3;

type NewsBoardProps = {
  stories: BoardStory[];
  /** A card that is not a story of its own (the two cities), shown with its topic. */
  extra?: { topic: NewsCategory; card: ReactNode };
  limits: FrontLayoutLimits;
  children?: ReactNode;
};

/**
 * The news front, laid out like a sports app: topic buttons, the lead story, a numbered list of the
 * next biggest, a card per topic, then "Latest". A topic button shows that topic alone, as the lead
 * and a list.
 */
export function NewsBoard({ stories, extra, limits, children }: NewsBoardProps) {
  const [topic, setTopic] = useState<Topic>("all");

  // Next keeps the page alive when the reader leaves it: come back to everything, not a filter.
  useEffect(() => () => setTopic("all"), []);

  const topics: Topic[] = [
    "all",
    ...NEWS_CATEGORIES.filter((id) => stories.some((story) => story.topic === id)),
  ];
  const countOf = (id: Topic) => (id === "all" ? stories.length : stories.filter((story) => story.topic === id).length);
  const chosen = topics.includes(topic) ? topic : "all";
  const shown = chosen === "all" ? stories : stories.filter((story) => story.topic === chosen);
  // One topic needs no cards by topic: everything after the lead is one list.
  const front = arrangeFront(shown, chosen === "all" ? NEWS_CATEGORIES : [], limits);
  const showExtra = extra && (chosen === "all" || chosen === extra.topic);

  return (
    <div className="fm">
      {topics.length > 2 && (
        <div className="fm-chips">
          {topics.map((id) => (
            <button
              key={id}
              type="button"
              className="fm-chip"
              aria-pressed={id === chosen}
              onClick={() => setTopic(id)}
            >
              <T k={id === "all" ? "filter.all" : `news.${id}`} />{" "}
              <span className="fm-chip-count">{countOf(id)}</span>
            </button>
          ))}
        </div>
      )}
      {children}

      {front.lead && <div className="fm-lead">{front.lead.hero}</div>}

      {front.top.length > 0 && (
        <section className="fm-card" aria-labelledby="fm-top-title">
          <h2 id="fm-top-title" className="fm-card-title">
            <T k={chosen === "all" ? "news.topStories" : `news.${chosen}`} />
          </h2>
          <ol className="fm-rows fm-ranked">
            {front.top.map((story) => (
              <Item key={story.id} node={story.row} />
            ))}
          </ol>
        </section>
      )}

      {showExtra && <div className="fm-extra">{extra.card}</div>}

      {front.sections.map((section) => {
        const [feature, ...rows] = section.stories;
        return (
          <section key={section.topic} className="fm-card" data-topic={section.topic} aria-labelledby={`fm-${section.topic}-title`}>
            <h2 id={`fm-${section.topic}-title`} className="fm-card-title">
              <T k={`news.${section.topic}`} />
            </h2>
            {feature?.feature}
            {rows.length > 0 && (
              <ol className="fm-rows">
                {rows.map((story) => (
                  <Item key={story.id} node={story.row} />
                ))}
              </ol>
            )}
          </section>
        );
      })}

      {front.latest.length + front.more.length > 0 && (
        <section
          className="fm-card"
          data-columns={WIDE_COLUMNS - (front.sections.length % WIDE_COLUMNS)}
          aria-labelledby="fm-latest-title"
        >
          <h2 id="fm-latest-title" className="fm-card-title">
            <T k="news.latest" />
          </h2>
          {front.latest.length > 0 && (
            <ol className="fm-rows">
              {front.latest.map((story) => (
                <Item key={story.id} node={story.row} />
              ))}
            </ol>
          )}
          <MoreStories count={front.more.length}>
            <ol className="fm-rows">
              {front.more.map((story) => (
                <Item key={story.id} node={story.row} />
              ))}
            </ol>
          </MoreStories>
        </section>
      )}
    </div>
  );
}

/** A row is already an <li> from the server. */
const Item = ({ node }: { node: ReactNode }) => <>{node}</>;
