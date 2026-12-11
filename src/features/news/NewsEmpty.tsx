import Image from "next/image";
import type { ReactNode } from "react";
import { NEWS_STAGE_MOMENTS } from "@/config/news";
import { T } from "@/i18n/language";

/** Nothing to read yet: the stadium before the gates open, and the table meanwhile. */
export function NewsEmpty({ israel, table }: { israel: boolean; table: ReactNode }) {
  return (
    <div className="nf">
      <section className="nf-cover nf-empty" data-surface="dark">
        <div className="nf-lights">
          <Image src={NEWS_STAGE_MOMENTS.transfers.src} alt="" fill sizes="100vw" priority />
        </div>
        <p className="nf-cover-words nf-empty-words">
          <T k={israel ? "edition.israelEmpty" : "news.empty"} />
        </p>
      </section>
      <div className="nf-rest">{table}</div>
    </div>
  );
}
