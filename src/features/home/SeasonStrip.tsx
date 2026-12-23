"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type PointerEvent } from "react";
import { Icon } from "@/components/Icon";
import type { SeasonMatch } from "@/domain/home";
import { useLanguage, useT } from "@/i18n/language";
import { kickoffTime, matchSides } from "../matches/sides";
import { formatMatchDate } from "./format";
import { describeMatch, getMatchOutcome } from "./season-story";
import { stripeAt } from "./stripe-at";

type SeasonStripProps = { matches: SeasonMatch[]; lastPlayedIndex: number; nextIndex: number };

/**
 * The whole season as one strip, a bar per match: blue for a win, garnet for a defeat, an outline
 * for one still to come, gold for the next. Drag along it to pick a match; the line under it opens
 * that match. The Table page has the same season woven as the full shirt.
 */
export function SeasonStrip({ matches, lastPlayedIndex, nextIndex }: SeasonStripProps) {
  const t = useT();
  const language = useLanguage();
  const strip = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(Math.max(lastPlayedIndex, 0));
  const match = matches[selected];
  if (!match) return null;

  const selectFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = strip.current?.getBoundingClientRect();
    if (box) setSelected(stripeAt(event.clientX, box, matches.length));
  };

  const outcome = getMatchOutcome(match);
  const { opponent, score } = matchSides(match, language, {
    barca: t("common.barca"),
    tbd: t("common.tbd"),
  });

  return (
    <div className="strip">
      {/* data-no-swipe: a sideways finger here picks a match, it does not change page. */}
      <div
        ref={strip}
        className="strip-bars"
        data-no-swipe
        onPointerDown={selectFromPointer}
        onPointerMove={selectFromPointer}
      >
        {matches.map((item, index) => (
          <span
            key={item.id}
            className="strip-bar"
            data-outcome={getMatchOutcome(item) ?? undefined}
            data-next={index === nextIndex || undefined}
            data-selected={index === selected || undefined}
          />
        ))}
        {/* The real control: keyboards and screen readers use this, pointers use the bars. */}
        <input
          type="range"
          className="strip-input"
          min={0}
          max={matches.length - 1}
          value={selected}
          onChange={(event) => setSelected(Number(event.target.value))}
          aria-label={t("season.choose")}
          aria-valuetext={describeMatch(match, language)}
        />
      </div>

      <Link href={`/matches/${match.id}`} className="strip-match" aria-label={describeMatch(match, language)}>
        {opponent.logoUrl && <Image src={opponent.logoUrl} alt="" width={24} height={24} unoptimized />}
        <bdi className="strip-name">{opponent.name}</bdi>
        <span className="strip-date">{formatMatchDate(match.kickoffAt, language)}</span>
        <span className="ov-chip" data-outcome={outcome ?? undefined}>
          {outcome ? score : (kickoffTime(match.kickoffAt, language) ?? t("common.vs"))}
        </span>
        <Icon name="arrow" className="icon strip-go" />
      </Link>
    </div>
  );
}
