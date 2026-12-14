import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import type { LeagueRow } from "@/domain/home";
import { rivalsIn, topicOf, type NewsStory } from "./stories";

/**
 * Barça's crest beside the rival's, on a match story whose headline names a league club. No score:
 * a number read from a headline could put the wrong side ahead.
 */
export function MatchCrests({ story, table }: { story: NewsStory; table: LeagueRow[] }) {
  if (topicOf(story) !== "match") return null;
  const [rival] = rivalsIn(story, table);
  if (!rival?.logoUrl) return null;
  return (
    <span className="fm-crests">
      <span className="fm-crest">
        <Image src={BARCA_CREST_URL} alt="" width={40} height={40} unoptimized />
      </span>
      <span className="fm-crest">
        <Image src={rival.logoUrl} alt={rival.name} width={40} height={40} unoptimized />
      </span>
    </span>
  );
}
