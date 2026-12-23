import { T } from "@/i18n/language";
import { LegendRace } from "./LegendRace";
import { SceneHead } from "./SceneHead";

export function Legends({ season, points }: { season: string; points: number[] }) {
  return (
    <>
      <SceneHead
        id="legends"
        title={<T k="insights.legends.title" />}
        info={
          <p>
            <T k="insights.legends.source" />
          </p>
        }
      />
      <LegendRace season={season} points={points} />
    </>
  );
}
