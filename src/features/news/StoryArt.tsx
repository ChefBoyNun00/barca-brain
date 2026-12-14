import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import { T } from "@/i18n/language";
import type { SquadPlayer } from "@/domain/home";
import { Jersey } from "../squad/Jersey";
import { getJersey } from "../squad/jersey-data";
import { MomentPicture } from "./MomentPicture";
import { topicOf, type Story } from "./stories";

type StoryArtProps = { story: Story; squad: SquadPlayer[]; size: "hero" | "tile" };

/**
 * The picture for a story with no outlet photo: the back of the shirt of the player the story is
 * about, name and number, as the squad page draws it; else a photo of the club. No player photos:
 * Daniel took the faces out of the news.
 */
export function StoryArt({ story, squad, size }: StoryArtProps) {
  const topic = topicOf(story);
  const player = story.players.flatMap((name) => squad.find((p) => p.name === name) ?? [])[0];

  return (
    <div
      className="story-art"
      data-topic={topic}
      data-size={size}
      data-photo={player ? undefined : "true"}
      data-jersey={player ? "true" : undefined}
      aria-hidden="true"
    >
      <Image
        className="story-art-crest"
        src={BARCA_CREST_URL}
        alt=""
        width={160}
        height={160}
        unoptimized
      />
      {player ? (
        <span className="story-art-jersey">
          <Jersey jersey={getJersey(player)} keeper={player.position === "GK"} mode="back" />
        </span>
      ) : (
        <MomentPicture
          story={story}
          sizes={size === "hero" ? "(min-width: 1024px) 60vw, 100vw" : "(min-width: 768px) 33vw, 100vw"}
        />
      )}
      <span className="story-art-badge">
        <T k={`news.${topic}`} />
      </span>
    </div>
  );
}
