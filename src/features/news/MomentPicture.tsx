import Image from "next/image";
import { fallbackMomentOf, type Story } from "./stories";

/** A photo of the club for a story that has none of its own (free licence, credited on /credits). */
export function MomentPicture({ story, sizes }: { story: Story; sizes: string }) {
  const moment = fallbackMomentOf(story);
  return (
    <span className="nf-moment">
      <Image
        src={moment.src}
        alt=""
        fill
        sizes={sizes}
        style={moment.focus ? { objectPosition: moment.focus } : undefined}
      />
    </span>
  );
}
