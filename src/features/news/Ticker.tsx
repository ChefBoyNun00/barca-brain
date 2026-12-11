"use client";

import { useState, type CSSProperties } from "react";
import { useT } from "@/i18n/language";
import { StoryAge } from "./StoryAge";
import { StoryLink } from "./StoryLink";
import { StoryHeadline } from "./StoryText";
import type { NewsStory } from "./stories";

/** Seconds each headline takes to cross, so more headlines never means a faster ticker. */
const SECONDS_PER_HEADLINE = 9;

/**
 * The newest headlines running past, like the board along the touchline. It says "Breaking" only
 * when something really just broke. It stops under a pointer, under keyboard focus, and with its
 * own button; for a reader who asked for less motion it is a still row to scroll by hand.
 */
export function Ticker({ stories, now, breaking }: { stories: NewsStory[]; now: Date; breaking: boolean }) {
  const t = useT();
  const [paused, setPaused] = useState(false);
  if (stories.length < 2) return null;
  const run = (copy: boolean) => (
    <ul className="nf-ticker-run" aria-hidden={copy || undefined}>
      {stories.map((story) => (
        <li key={story.id}>
          <StoryLink story={story} tabIndex={copy ? -1 : undefined}>
            <bdi>
              <StoryHeadline story={story} />
            </bdi>
            <span className="nf-ticker-age">
              <StoryAge date={story.latestAt} now={now} />
            </span>
          </StoryLink>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="nf-ticker" aria-labelledby="nf-ticker-title" data-paused={paused || undefined} data-no-swipe>
      <h2 id="nf-ticker-title" className="nf-ticker-title">
        {breaking && <span className="nf-pulse" aria-hidden="true" />}
        {t(breaking ? "news.breaking" : "news.latest")}
      </h2>
      {/* Beside the title, not at the far end: on a phone the Ask button floats over that corner. */}
      <button
        type="button"
        className="nf-ticker-button"
        aria-label={t(paused ? "news.tickerPlay" : "news.tickerPause")}
        onClick={() => setPaused((was) => !was)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d={paused ? "M8 5.5v13l10.5-6.5z" : "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"} />
        </svg>
      </button>
      <div className="nf-ticker-window">
        <div
          className="nf-ticker-belt"
          style={{ "--ticker-time": `${stories.length * SECONDS_PER_HEADLINE}s` } as CSSProperties}
        >
          {run(false)}
          {/* The same headlines again, so the loop has no gap. */}
          {run(true)}
        </div>
      </div>
    </section>
  );
}
