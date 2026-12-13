import Image from "next/image";
import type { ReactNode } from "react";
import type { Moment } from "@/config/moments";

/**
 * The top of every main page: the page's own photo as a short band, the title over it.
 * The same header as home, so every page opens the same way, like a team page in a sports app.
 */
export function PageHeader({
  moment,
  title,
  titleId,
  children,
}: {
  moment: Moment;
  title: ReactNode;
  /** For a section elsewhere on the page that is named by this title. */
  titleId?: string;
  children?: ReactNode;
}) {
  return (
    <header className="ov-hero ov-hero-page">
      <Image
        className="ov-hero-photo"
        src={moment.src}
        alt=""
        fill
        priority
        sizes="100vw"
        style={moment.focus ? { objectPosition: moment.focus } : undefined}
      />
      <div className="ov-wrap ov-hero-inner">
        <div className="ov-hero-text">
          <h1 id={titleId} className="ov-hero-title">
            {title}
          </h1>
          {children}
        </div>
      </div>
    </header>
  );
}
