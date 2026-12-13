import Image from "next/image";
import { DuoPhoto } from "@/components/DuoPhoto";
import { BARCA_CREST_URL } from "@/config/display";
import { T } from "@/i18n/language";
import type { SquadPlayer } from "@/domain/home";
import { MomentPicture } from "./MomentPicture";
import { topicOf, type Story } from "./stories";

type StoryArtProps = { story: Story; squad: SquadPlayer[]; size: "hero" | "tile" };

/**
 * The picture for a story with no outlet photo: the freely licensed photo of the player the story
 * is about, else a photo of the club.
 */
export function StoryArt({ story, squad, size }: StoryArtProps) {
  const topic = topicOf(story);
  const player = story.players.flatMap((name) => squad.find((p) => p.name === name) ?? [])[0];

  return (
    <div
      className="story-art"
      data-topic={topic}
      data-size={size}
      data-photo="true"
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
      {player?.photo ? (
        <DuoPhoto
          player={player}
          className="story-art-photo"
          sizes={size === "hero" ? "(min-width: 1024px) 60vw, 100vw" : "(min-width: 768px) 33vw, 100vw"}
        />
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
