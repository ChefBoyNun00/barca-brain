import Image from "next/image";
import { NEWS_STAGE_MOMENTS } from "@/config/news";
import type { Moment } from "@/config/moments";
import { T } from "@/i18n/language";
import { MomentPicture } from "./MomentPicture";
import { OutletPhoto } from "./OutletPhoto";
import { photoOf, topicOf, type Story } from "./stories";

type PictureProps = { story: Story; priority?: boolean };

/** Unicode isolates: a Hebrew outlet name in an English line, or the other way round, keeps its
 *  own direction and never reorders the numbers around it. */
export const isolate = (name: string) => `⁨${name}⁩`;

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
 * The picture behind a whole screen: the outlet's photo, else one of the club's nights (free
 * licence, credited on /credits). Never empty, and never a player cut-out: Daniel took those out.
 */
export function StagePicture({ story }: PictureProps) {
  const moment: Moment = NEWS_STAGE_MOMENTS[topicOf(story)];
  const fallback = (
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

/** The picture on a poster or a row. With no photo from an outlet, a club photo. */
export function PosterPicture({ story, priority = false }: PictureProps) {
  const fallback = <MomentPicture story={story} sizes="(min-width: 900px) 40vw, 100vw" />;
  return <OutletPicture story={story} priority={priority} fallback={fallback} />;
}
