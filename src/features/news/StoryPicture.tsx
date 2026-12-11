import Image from "next/image";
import { DuoPhoto } from "@/components/DuoPhoto";
import { BARCA_CREST_URL } from "@/config/display";
import { NEWS_STAGE_MOMENTS } from "@/config/news";
import type { Moment } from "@/config/moments";
import type { SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import { OutletPhoto } from "./OutletPhoto";
import { photoOf, topicOf, type Story } from "./stories";

type PictureProps = { story: Story; squad: SquadPlayer[]; priority?: boolean };

/** Unicode isolates: a Hebrew outlet name in an English line, or the other way round, keeps its
 *  own direction and never reorders the numbers around it. */
export const isolate = (name: string) => `⁨${name}⁩`;

const playerOf = (story: Story, squad: SquadPlayer[]) =>
  story.players.flatMap((name) => squad.find((player) => player.name === name && player.photo) ?? [])[0];

function OutletPicture({ story, priority, fallback }: { story: Story; priority: boolean; fallback: React.ReactNode }) {
  const photo = photoOf(story);
  if (!photo) return fallback;
  return (
    <OutletPhoto
      src={photo.url}
      priority={priority}
      // Every photo is the outlet's, so every photo says whose it is, small, in its corner.
      credit={<T k="news.photoBy" vars={{ outlet: isolate(photo.outlet) }} />}
      fallback={fallback}
    />
  );
}

/**
 * The picture behind a whole screen: the outlet's photo, else our own photo of the player it is
 * about, else one of the club's nights (free licence, credited on /credits). Never empty.
 */
export function StagePicture({ story, squad }: PictureProps) {
  const player = playerOf(story, squad);
  const moment: Moment = NEWS_STAGE_MOMENTS[topicOf(story)];
  const fallback = player ? (
    <DuoPhoto player={player} sizes="100vw" priority />
  ) : (
    <Image
      src={moment.src}
      alt=""
      fill
      sizes="100vw"
      priority
      style={moment.focus ? { objectPosition: moment.focus } : undefined}
    />
  );
  return <OutletPicture story={story} priority fallback={fallback} />;
}

/**
 * The picture on a poster. With no photo from an outlet or of a player, the poster is the club's
 * colours and a crest: the rival's when the story is about one of them, else Barça's.
 */
export function PosterPicture({
  story,
  squad,
  crestUrl,
  priority = false,
}: PictureProps & { crestUrl?: string | null }) {
  const player = playerOf(story, squad);
  const fallback = player ? (
    <DuoPhoto player={player} sizes="(min-width: 900px) 40vw, 100vw" />
  ) : (
    <span className="nf-colours" data-topic={topicOf(story)}>
      <Image src={crestUrl ?? BARCA_CREST_URL} alt="" width={320} height={320} unoptimized />
    </span>
  );
  return <OutletPicture story={story} priority={priority} fallback={fallback} />;
}
