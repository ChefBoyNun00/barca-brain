"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { Side } from "./sides";
import "./fixture.css";

const CREST = 80;

function Team({ side }: { side: Side }) {
  return (
    <div className="fx-team">
      {side.logoUrl ? (
        <Image src={side.logoUrl} alt="" width={CREST} height={CREST} unoptimized />
      ) : (
        <span className="ov-crest-blank" />
      )}
      <bdi className="fx-name">{side.name}</bdi>
    </div>
  );
}

type FixtureProps = {
  left: Side;
  right: Side;
  /** Which side is Barça: their half of the card is the shirt. */
  isHome: boolean;
  /** The time or the score, and what goes under it. */
  mark: string;
  under: ReactNode;
  /** False when the match stands on something else already, such as home's stadium photo. */
  ground?: boolean;
};

/**
 * Two teams face to face, the way every big sports app draws a match. Barça's half is the club's
 * cloth; the other half takes its colour from the opponent's own crest, so no club colours are kept
 * anywhere by hand. Home, Matches, the match page and the table all use this one drawing.
 */
export function Fixture({ left, right, isHome, mark, under, ground = true }: FixtureProps) {
  const opponent = isHome ? right : left;
  return (
    <>
      {ground && <FixtureGround isHome={isHome} crestUrl={opponent.logoUrl} />}
      <div className="fx">
        <Team side={left} />
        <div className="fx-mid">
          <span className="fx-mark">{mark}</span>
          <span className="fx-under">{under}</span>
        </div>
        <Team side={right} />
      </div>
    </>
  );
}

/** The two halves behind a match. It fills the nearest positioned parent; `isHome` puts Barça's half first. */
export function FixtureGround({ isHome, crestUrl }: { isHome: boolean; crestUrl: string | null }) {
  return (
    <span aria-hidden="true" className="fx-ground" data-home={isHome}>
      {crestUrl && (
        <span className="fx-colour" style={{ "--crest": `url("${encodeURI(crestUrl)}")` } as CSSProperties} />
      )}
      <span className="fx-cloth" />
    </span>
  );
}
