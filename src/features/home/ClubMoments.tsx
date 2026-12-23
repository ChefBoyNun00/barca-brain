"use client";

import Image from "next/image";
import Link from "next/link";
import type { Moment } from "@/config/moments";
import { useLanguage, useT } from "@/i18n/language";
import "./club-moments.css";

/** "Johan Cruyff in the air, 1974" → the words and the year, so the year can be drawn big. */
export function splitYear(label: string) {
  const match = /^(.*),\s*(\d{4})$/.exec(label);
  return match ? { text: match[1], year: match[2] } : { text: label, year: null };
}

/**
 * The end of home: the club's own photos, large and with nothing drawn over them. A strip to
 * swipe on a phone, a wall on a wide screen. Each one opens the club's story.
 */
export function ClubMoments({ moments }: { moments: readonly Moment[] }) {
  const t = useT();
  const language = useLanguage();
  return (
    <section aria-labelledby="club-moments" className="cm">
      <div className="ov-wrap cm-head">
        <h2 id="club-moments" className="cm-title" lang="ca">
          <bdi>{t("motto.line")}</bdi>
        </h2>
        <Link href="/club" className="ov-more">
          {t("motto.cta")} {t("arrow.forward")}
        </Link>
      </div>
      <ul className="cm-wall">
        {moments.map((moment, index) => {
          const { text, year } = splitYear(language === "he" ? moment.labelHe : moment.label);
          return (
            <li key={moment.src} className="cm-item">
              <Link href="/club" className="cm-link">
                <span className="cm-photo">
                  <Image
                    src={moment.src}
                    alt=""
                    fill
                    sizes={index === 0 ? "(max-width: 899px) 110vw, 640px" : "(max-width: 899px) 110vw, 420px"}
                    style={moment.focus ? { objectPosition: moment.focus } : undefined}
                  />
                </span>
                <span className="cm-caption">
                  {year && <span className="cm-year">{year}</span>}
                  <span className="cm-text">{text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
