import { T } from "@/i18n/language";
import type { UpClose as UpCloseData } from "../brain/up-close";
import { WithDates } from "../brain/Words";
import { SceneHead } from "./SceneHead";
import { UpCloseChart } from "./UpCloseChart";

/** The latest matches from Highlightly's numbers: the chances made and given away, match by match. */
export function UpClose({ close }: { close: UpCloseData }) {
  const first = close.matches[0];
  const last = close.matches.at(-1);
  if (!first || !last) return null;
  return (
    <>
      <SceneHead
        id="close"
        title={<T k="insights.close.title" vars={{ count: close.matches.length }} />}
        note={<WithDates k="insights.close.dates" from={first.kickoffAt} to={last.kickoffAt} />}
        info={
          <>
            <p>
              <T
                k="insights.close.xg"
                vars={{
                  goals: close.goalsFor,
                  xg: close.xgFor.toFixed(1),
                  against: close.goalsAgainst,
                  xgAgainst: close.xgAgainst.toFixed(1),
                }}
              />
            </p>
            <p className="iv-fine">
              <T k="room.sourceHighlightly" />
            </p>
          </>
        }
      />
      <UpCloseChart matches={close.matches} />
    </>
  );
}
