"use client";

import Link from "next/link";
import { NEWS_BRIEFING_FRESH_HOURS } from "@/config/news";
import type { SeasonMatch } from "@/domain/home";
import type { NewsBriefing } from "@/domain/news";
import { useLanguage, useT } from "@/i18n/language";
import { displayTeam, formatKickoff } from "../home/format";
import { StoryAge } from "../news/StoryAge";
import { ShareBar } from "../share/ShareBar";
import { briefingInLanguage, israelDay, israelIsoDay, storyPath } from "./today";

type TodayViewProps = { now: Date; briefing: NewsBriefing | null; nextMatch: SeasonMatch | null };

/** The morning page: the day in Israel, the briefing in a minute, and the next match. */
export function TodayView({ now, briefing, nextMatch }: TodayViewProps) {
  const t = useT();
  const language = useLanguage();
  const text = briefingInLanguage(briefing, language, now, NEWS_BRIEFING_FRESH_HOURS);

  return (
    <>
      <p className="eyebrow">{israelDay(now, language)}</p>
      <h1 className="display-title">{t("today.title")}</h1>

      {text && briefing ? (
        <section aria-labelledby="today-brief" className="rd-brief today-brief">
          <h2 id="today-brief" className="rd-brief-headline" lang={language} dir="auto">
            {text.headline}
          </h2>
          <ul className="rd-brief-list" lang={language} dir="auto">
            {text.bullets.map((bullet) => {
              const path = storyPath(bullet.topic);
              return (
                <li key={bullet.text}>
                  {bullet.text}
                  {path && (
                    <>
                      {" "}
                      <Link href={path} className="today-story-link">
                        {t("today.readStory")}
                      </Link>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="today-updated">
            <StoryAge date={briefing.createdAt} now={now} label="news.updated" />
          </p>
        </section>
      ) : (
        <section className="rd-brief today-brief">
          <p>{t("today.empty")}</p>
          <p className="mt-3">
            <Link href="/news" className="today-story-link">
              {t("today.toNews")}
            </Link>
          </p>
        </section>
      )}

      {nextMatch && (
        <section aria-labelledby="today-next" className="today-next">
          <h2 id="today-next" className="eyebrow">
            {t("today.next")}
          </h2>
          <Link href={`/matches/${nextMatch.id}`} className="today-next-link">
            <bdi className="today-next-team">
              {nextMatch.opponent ? displayTeam(nextMatch.opponent.name, language) : t("common.tbd")}
            </bdi>
            <span className="today-next-when">
              {t(nextMatch.isHome ? "match.home" : "match.away")} · {formatKickoff(nextMatch.kickoffAt, language)}
            </span>
          </Link>
        </section>
      )}

      {text && (
        <section aria-labelledby="today-share" className="today-share">
          <h2 id="today-share" className="eyebrow">
            {t("today.shareTitle")}
          </h2>
          <ShareBar
            path={`/today?day=${israelIsoDay(now)}`}
            cardPath={`/card/today?lang=${language}&day=${israelIsoDay(now)}`}
            title={text.headline}
          />
        </section>
      )}
    </>
  );
}
