import Link from "next/link";
import { Icon } from "@/components/Icon";
import { HOME_TOP_STORY_FACTS } from "@/config/news";
import type { SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import { Picture, StoryLabel, StoryMeta } from "../news/ReaderCard";
import { StoryLink } from "../news/StoryLink";
import { StoryHeadline, StoryKeyPoints, StoryStandfirst } from "../news/StoryText";
import { isUntranslated, standfirstOf, type NewsStory } from "../news/stories";
import "./top-story.css";

/** The day's biggest story, drawn large: the whole photo, the headline and the facts that matter. */
export function TopStory({ story, squad, now }: { story: NewsStory; squad: SquadPlayer[]; now: Date }) {
  return (
    <section className="top" aria-labelledby="home-top">
      <div className="top-head">
        <h2 id="home-top" className="top-title">
          <T k="news.topStory" />
        </h2>
        <Link href="/news" className="ov-more">
          <T k="home.allNews" />
          <Icon name="arrow" />
        </Link>
      </div>
      <StoryLink story={story} className="top-link">
        <div className="top-photo">
          <Picture story={story} squad={squad} size="hero" />
        </div>
        <div className="top-words">
          <StoryLabel story={story} />
          <h3 className="top-headline" dir="auto" lang={isUntranslated(story) ? story.lead.language : undefined}>
            <StoryHeadline story={story} />
          </h3>
          {standfirstOf(story) && (
            <p className="top-summary" dir="auto">
              <StoryStandfirst story={story} />
            </p>
          )}
          {story.writeup && <StoryKeyPoints writeup={story.writeup} max={HOME_TOP_STORY_FACTS} />}
          <StoryMeta story={story} now={now} />
          {story.writeup && (
            <p className="ai-label">
              <T k="news.aiLabel" />
            </p>
          )}
        </div>
      </StoryLink>
    </section>
  );
}
