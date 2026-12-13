"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { NEWS_CATEGORIES, type NewsCategory } from "@/domain/news";
import { T, useT } from "@/i18n/language";
import { MoreStories } from "./MoreStories";

export type BoardStory = {
  id: string;
  topic: NewsCategory;
  headline: string;
  /** The same story drawn twice on the server: large for the deck, small for the list. */
  card: ReactNode;
  row: ReactNode;
};

type Topic = NewsCategory | "all";

type NewsBoardProps = {
  stories: BoardStory[];
  /** A card that is not a story of its own (the two cities), shown with its topic. */
  extra?: { topic: NewsCategory; card: ReactNode };
  /** How many stories are swiped through, and how many show in all before "More stories". */
  deckSize: number;
  first: number;
  children?: ReactNode;
};

/** Where the extra card sits among the stories: after the two biggest (the lead, then the first card). */
const EXTRA_POSITION = 2;

/**
 * The news page: topic buttons, the biggest stories as cards to swipe sideways, and everything else
 * in a short list. A topic button refills both, so nothing on that topic is left further down.
 */
export function NewsBoard({ stories, extra, deckSize, first, children }: NewsBoardProps) {
  const t = useT();
  const [topic, setTopic] = useState<Topic>("all");

  // Next keeps the page alive when the reader leaves it: come back to everything, not a filter.
  useEffect(() => () => setTopic("all"), []);

  const topics: Topic[] = [
    "all",
    ...NEWS_CATEGORIES.filter((id) => stories.some((story) => story.topic === id)),
  ];
  const chosen = topics.includes(topic) ? topic : "all";
  const shown = chosen === "all" ? stories : stories.filter((story) => story.topic === chosen);

  // The biggest story stands alone at the top, large; the next ones are the cards to swipe.
  const [lead] = shown;
  const slides = shown.slice(1, deckSize).map((story) => ({ id: story.id, name: story.headline, node: story.card }));
  if (extra && (chosen === "all" || chosen === extra.topic)) {
    slides.splice(Math.min(EXTRA_POSITION - 1, slides.length), 0, { id: "extra", name: t("news.twoCities"), node: extra.card });
  }
  const rows = shown.slice(deckSize, first);
  const more = shown.slice(first);

  return (
    <div className="nf nd">
      {topics.length > 2 && (
        <div className="nd-topics">
          {topics.map((id) => (
            <button
              key={id}
              type="button"
              className="nd-topic"
              aria-pressed={id === chosen}
              onClick={() => setTopic(id)}
            >
              <T k={id === "all" ? "filter.all" : `news.${id}`} />
            </button>
          ))}
        </div>
      )}
      {children}
      {lead && <div className="nd-lead">{lead.card}</div>}
      {/* Keyed, so a new topic starts from its first card. */}
      {slides.length > 0 && <Deck key={chosen} slides={slides} />}
      {rows.length > 0 && (
        <div className="nf-rest">
          <section aria-labelledby="nf-rows-title">
            <div className="nf-section-head">
              <h2 id="nf-rows-title" className="nf-section-title">
                <T k="news.everything" />
              </h2>
            </div>
            <ol className="nf-rows">
              {rows.map((story) => (
                <Item key={story.id} node={story.row} />
              ))}
            </ol>
            <MoreStories count={more.length}>
              <ol className="nf-rows">
                {more.map((story) => (
                  <Item key={story.id} node={story.row} />
                ))}
              </ol>
            </MoreStories>
          </section>
        </div>
      )}
    </div>
  );
}

/** A row is already an <li> from the server. */
const Item = ({ node }: { node: ReactNode }) => <>{node}</>;

type Slide = { id: string; name: string; node: ReactNode };

/** Cards side by side that snap into place: the finger swipes them, the buttons step through them. */
function Deck({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState({ first: 0, last: 0 });
  const count = slides.length;

  // Which cards are in view, watched rather than worked out from scroll positions, which run
  // backwards in Hebrew.
  useEffect(() => {
    const list = track.current;
    if (!list) return;
    const visible = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Array.prototype.indexOf.call(list.children, entry.target);
          if (entry.intersectionRatio >= 0.6) visible.add(index);
          else visible.delete(index);
        }
        if (visible.size > 0) setSeen({ first: Math.min(...visible), last: Math.max(...visible) });
      },
      { root: list, threshold: 0.6 },
    );
    for (const slide of list.children) observer.observe(slide);
    return () => observer.disconnect();
  }, [count]);

  const go = (index: number) =>
    track.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "start" });

  const atStart = seen.first <= 0;
  const atEnd = seen.last >= count - 1;

  return (
    <div className="nd-deck">
      <ul className="nd-track" ref={track}>
        {slides.map((slide) => (
          <li key={slide.id} className="nd-slide">
            {slide.node}
          </li>
        ))}
      </ul>
      {!(atStart && atEnd) && (
        <div className="nd-steps">
          <button
            type="button"
            className="nd-step"
            aria-label={slides[seen.first - 1]?.name ?? slides[0]?.name}
            disabled={atStart}
            onClick={() => go(seen.first - 1)}
          >
            <T k="arrow.back" />
          </button>
          <p className="nd-count" dir="ltr">
            {seen.first + 1} / {count}
          </p>
          <button
            type="button"
            className="nd-step"
            aria-label={slides[seen.first + 1]?.name ?? slides[count - 1]?.name}
            disabled={atEnd}
            onClick={() => go(seen.first + 1)}
          >
            <T k="arrow.forward" />
          </button>
        </div>
      )}
    </div>
  );
}
