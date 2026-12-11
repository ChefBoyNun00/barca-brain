import Image from "next/image";
import { BARCA_CREST_URL } from "@/config/display";
import type { LeagueRow } from "@/domain/home";
import { T } from "@/i18n/language";
import { StoryLink } from "./StoryLink";
import { isolate } from "./StoryPicture";
import { keepScores, type CityTake, type NewsStory } from "./stories";

/** Real Madrid as the league table names it: the crest for Madrid's side comes from there. */
const MADRID_CLUB = "Real Madrid";

type TwoCitiesProps = {
  story: NewsStory;
  barcelona: CityTake;
  madrid: CityTake;
  table: LeagueRow[];
};

function Side({ city, take, crestUrl }: { city: "barcelona" | "madrid"; take: CityTake; crestUrl: string | null }) {
  return (
    <div className="nf-city" data-city={city}>
      {crestUrl && <Image className="nf-city-crest" src={crestUrl} alt="" width={240} height={240} unoptimized />}
      <blockquote className="nf-city-headline" lang={take.language} dir="auto">
        {keepScores(take.headline)}
      </blockquote>
      <p className="nf-city-outlet">
        {isolate(take.outlet)}, <T k={`news.${city}`} />
      </p>
    </div>
  );
}

/** One story told by both cities' press, side by side: the rivalry, in the papers' own headlines. */
export function TwoCities({ story, barcelona, madrid, table }: TwoCitiesProps) {
  const madridCrest = table.find((row) => row.name === MADRID_CLUB)?.logoUrl ?? null;
  return (
    <section className="nf-cities" aria-labelledby="nf-cities-title">
      <div className="nf-section-head">
        <h2 id="nf-cities-title" className="nf-section-title">
          <T k="news.twoCities" />
        </h2>
        <p>
          <T k="news.twoCitiesNote" />
        </p>
      </div>
      <StoryLink story={story} className="nf-cities-link">
        <Side city="barcelona" take={barcelona} crestUrl={BARCA_CREST_URL} />
        <Side city="madrid" take={madrid} crestUrl={madridCrest} />
        <span className="nf-cities-read">
          <T k="news.readStory" /> <T k="arrow.forward" />
        </span>
      </StoryLink>
    </section>
  );
}
