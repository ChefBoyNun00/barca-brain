import type { NewsCertainty } from "@/domain/news";
import { T } from "@/i18n/language";
import { NewMark } from "./NewMarks";
import { CERTAINTY_LABELS } from "./StoryCard";
import { StoryAge } from "./StoryAge";
import { isolate } from "./StoryPicture";
import { brokeAt, certaintyOf, topicOf, type NewsStory } from "./stories";

/** The labels worth a word. "Reported" and "news" are most stories, so they say nothing. */
const LABELLED: readonly NewsCertainty[] = ["official", "rumour", "opinion"];

/** Under a headline: "Transfers, Rumour, 24 outlets, 2h ago". One line, after the headline. */
export function StoryFacts({ story, now }: { story: NewsStory; now: Date }) {
  const topic = topicOf(story);
  const firmness = certaintyOf(story);
  return (
    <p className="nf-facts">
      <NewMark at={brokeAt(story)} />
      {/* "Other" is not a topic worth naming. */}
      {topic !== "other" && (
        <span className="nf-topic">
          <T k={`news.${topic}`} />
        </span>
      )}
      {firmness && LABELLED.includes(firmness) && (
        <span>
          <T k={CERTAINTY_LABELS[firmness]} />
        </span>
      )}
      <span>
        {story.outletCount > 1 ? (
          <T k="news.outlets" vars={{ count: story.outletCount }} />
        ) : (
          isolate(story.outlets[0] ?? "")
        )}
      </span>
      <span>
        <StoryAge date={story.latestAt} now={now} />
      </span>
    </p>
  );
}
