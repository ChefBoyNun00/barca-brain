import type { AlertKind } from "@/config/push";
import type { SeasonMatch } from "@/domain/home";
import { translate, type Language } from "@/i18n/dictionary";
import { kickoffTime, matchSides } from "@/features/matches/sides";

export type AlertMessage = { title: string; body: string; url: string; tag: string };

/** The notification for one match, in the reader's language, with the sides in the order the app shows them. */
export function alertMessage(kind: AlertKind, match: SeasonMatch, language: Language): AlertMessage {
  const { left, right, score } = matchSides(match, language, {
    barca: translate(language, "common.barca"),
    tbd: translate(language, "common.tbd"),
  });
  const line =
    kind === "result" && score ? `${left.name} ${score} ${right.name}` : `${left.name} – ${right.name}`;
  const time = kickoffTime(match.kickoffAt, language) ?? "";
  return {
    title: translate(language, `alerts.${kind}.title`),
    body: translate(language, `alerts.${kind}.body`, { match: line, time }),
    url: `/matches/${match.id}`,
    // One notification per match and kind: a repeat replaces the earlier one on the phone.
    tag: `${kind}-${match.id}`,
  };
}
