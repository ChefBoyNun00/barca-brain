import { FORM_MIN_MATCHES, FORM_MIN_MINUTES } from "@/config/insights";
import { T } from "@/i18n/language";
import type { FormXi } from "../brain/form-xi";
import type { CloseMatch } from "../brain/up-close";
import { FormPitch, type FormPlayer } from "./FormPitch";
import { SceneHead } from "./SceneHead";

/** The best eleven of the latest matches, by average rating. */
export function InForm({ xi, players, matches }: { xi: FormXi; players: Record<string, FormPlayer>; matches: CloseMatch[] }) {
  return (
    <>
      <SceneHead
        id="xi"
        title={<T k="insights.xi.title" />}
        info={
          <>
            <p>
              <T k="insights.xi.note" vars={{ matches: FORM_MIN_MATCHES, minutes: FORM_MIN_MINUTES }} />
            </p>
            <p className="iv-fine">
              <T k="room.sourceHighlightly" />
            </p>
          </>
        }
      />
      <FormPitch
        xi={xi}
        players={players}
        matches={matches.map(({ id, kickoffAt, opponent }) => ({ id, kickoffAt, opponent }))}
      />
    </>
  );
}
