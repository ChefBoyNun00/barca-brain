import type { CSSProperties } from "react";
import { BARCA_CREST_URL } from "@/config/display";
import { T } from "@/i18n/language";
import type { FieldLine } from "../brain/league-field";
import { LeaderText, MetricName, MetricValue, RankText } from "../brain/Words";
import { Crest } from "../Face";
import { SceneHead } from "./SceneHead";

/** Every La Liga team as a dot on one line per measure, so a narrow lead looks narrow. */
export function LeagueLines({ lines }: { lines: FieldLine[] }) {
  const teams = Math.max(...lines.map((line) => line.barca.of));
  return (
    <>
      <SceneHead
        id="rank"
        title={<T k="insights.rank.title" />}
        info={
          <>
            <p>
              <T k="insights.rank.note" vars={{ teams }} />
            </p>
            <p className="iv-fine">
              <T k="insights.page.source" />
            </p>
          </>
        }
      />
      <ul className="iv-lines">
        {lines.map((line, row) => (
          <li key={line.metric} data-first={line.barca.rank === 1 ? "" : undefined} style={{ "--i": row } as CSSProperties}>
            <h3>
              <MetricName metric={line.metric} />
            </h3>
            <p className="iv-line-rank">
              <RankText rank={line.barca} />
            </p>
            <p className="iv-line-value">
              <MetricValue value={line.barca.value} format={line.barca.format} />
            </p>
            <div className="iv-strip" aria-hidden="true">
              {line.teams
                .filter((team) => !team.isBarca)
                .map((team) => (
                  <i key={team.id} style={{ "--at": team.at } as CSSProperties} />
                ))}
              {line.teams
                .filter((team) => team.isBarca)
                .map((team) => (
                  <span key={team.id} style={{ "--at": team.at } as CSSProperties}>
                    <Crest url={BARCA_CREST_URL} size={28} />
                  </span>
                ))}
            </div>
            <p className="iv-line-lead iv-tall">
              {line.leader && (
                <LeaderText
                  team={line.leader.team.name}
                  others={line.leader.count - 1}
                  value={line.leader.value}
                  format={line.barca.format}
                />
              )}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
