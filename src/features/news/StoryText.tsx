"use client";

import { Fragment } from "react";
import { DuoPhoto } from "@/components/DuoPhoto";
import type { SquadPlayer } from "@/domain/home";
import type { NewsArticle, NewsBriefing, StoryWriteup } from "@/domain/news";
import { T, useLanguage } from "@/i18n/language";
import {
  headlineOf,
  hebrewHeadlineOf,
  hebrewStandfirstOf,
  keepScores,
  standfirstOf,
  type NewsStory,
} from "./stories";

// The reader's language lives in the browser, so these small pieces pick the text there.
// A Hebrew reader gets Hebrew wherever the news job has written it, and English until then.

export function StoryHeadline({ story }: { story: NewsStory }) {
  const hebrew = useLanguage() === "he" ? hebrewHeadlineOf(story) : null;
  return <>{keepScores(hebrew ?? headlineOf(story))}</>;
}

/** The short summary under a headline. */
export function StoryStandfirst({ story }: { story: NewsStory }) {
  const hebrew = useLanguage() === "he" ? hebrewStandfirstOf(story) : null;
  return <>{keepScores(hebrew ?? standfirstOf(story) ?? "")}</>;
}

/** Says a headline is still in its original language, unless that is the reader's own. */
export function TranslationPending({ story }: { story: NewsStory }) {
  const language = useLanguage();
  if (story.lead.language === language || (language === "he" && hebrewHeadlineOf(story))) {
    return null;
  }
  return (
    <p className="story-pending">
      <T k="news.pending" />
    </p>
  );
}

/** The write-up in the reader's language: its Hebrew once translated, else the English. */
export function useWriteupText(writeup: StoryWriteup) {
  return useLanguage() === "he" && writeup.hebrew ? writeup.hebrew : writeup;
}

/** After which paragraph each quote stands: spread through the story, never before its opening. */
function quoteAfter(paragraphs: number, quotes: number, index: number): number {
  return Math.min(paragraphs - 1, Math.floor(((index + 1) * paragraphs) / (quotes + 1)));
}

/** The write-up, with its quotes set large between the paragraphs, where a reader wants a breath. */
export function StoryBody({ writeup, squad }: { writeup: StoryWriteup; squad: SquadPlayer[] }) {
  const text = useWriteupText(writeup);
  const quotesAfter = (paragraph: number) =>
    text.quotes.flatMap((quote, index) =>
      quoteAfter(text.body.length, text.quotes.length, index) === paragraph ? [{ quote, index }] : [],
    );
  return (
    <>
      <div className="ns-body">
        {text.body.map((paragraph, at) => (
          <Fragment key={paragraph}>
            <p dir="auto">{paragraph}</p>
            {quotesAfter(at).map(({ quote, index }) => {
              // The English quote carries the name as the squad list spells it, in either language.
              const speaker = writeup.quotes[index]?.speaker;
              // His face goes with his first quote only; three in a row would be wallpaper.
              const isFirst = writeup.quotes.findIndex((other) => other.speaker === speaker) === index;
              const player = isFirst && squad.find(({ name, photo }) => photo && name === speaker);
              return (
                <figure key={quote.text} className="ns-quote" dir="auto">
                  {player && <DuoPhoto player={player} className="ns-quote-face" sizes="5rem" />}
                  <blockquote>“{quote.text}”</blockquote>
                  <figcaption>
                    {quote.speaker} · <cite>{quote.outlet}</cite>
                  </figcaption>
                </figure>
              );
            })}
          </Fragment>
        ))}
      </div>

      {text.whatsNext && (
        <section className="ns-whats-next" aria-labelledby="ns-whats-next-title">
          <h2 id="ns-whats-next-title">
            <T k="news.whatsNext" />
          </h2>
          <p dir="auto">{text.whatsNext}</p>
        </section>
      )}
    </>
  );
}

export function StoryKeyFacts({ writeup }: { writeup: StoryWriteup }) {
  const text = useWriteupText(writeup);
  if (text.keyFacts.length === 0) return null;
  return (
    <section className="ns-key-facts" aria-labelledby="ns-key-facts-title">
      <h2 id="ns-key-facts-title">
        <T k="news.keyFacts" />
      </h2>
      <ul>
        {text.keyFacts.map((fact) => (
          <li key={fact} dir="auto">
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One outlet's headline and summary, while the full story is still being written. */
export function CoverageText({ article }: { article: NewsArticle }) {
  const hebrew = useLanguage() === "he";
  const title = (hebrew && article.titleHe) || article.titleEn || article.titleOriginal;
  const summary = (hebrew && article.summaryHe) || article.summaryEn;
  return (
    <>
      <p className="ns-report-title" dir="auto">
        {title}
      </p>
      {summary && <p dir="auto">{summary}</p>}
    </>
  );
}

/** The day's briefing in the reader's language, marked so screen readers pronounce it right. */
export function BriefingWords({ briefing }: { briefing: NewsBriefing }) {
  const hebrew = useLanguage() === "he" ? briefing.hebrew : null;
  const text = hebrew ?? briefing;
  const lang = hebrew ? "he" : "en";
  return (
    <>
      <p className="rd-brief-headline" lang={lang} dir="auto">
        {text.headline}
      </p>
      <ul className="rd-brief-list" lang={lang} dir="auto">
        {text.bullets.map((bullet) => (
          <li key={bullet.text}>{bullet.text}</li>
        ))}
      </ul>
    </>
  );
}
