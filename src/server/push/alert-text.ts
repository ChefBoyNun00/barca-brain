import { PERSON_NAMES_HE } from "@/config/names-he";
import type { AlertKind } from "@/config/push";
import type { SeasonMatch } from "@/domain/home";
import { translate, type Language } from "@/i18n/dictionary";
import { formatMinute } from "@/features/match-room/format";
import { kickoffTime, matchSides } from "@/features/matches/sides";

export type AlertMessage = { title: string; body: string; url: string; tag: string };

/**
 * Who scored, for the reader. Null when the feed has not said, or said it only for an earlier goal,
 * or when a Hebrew reader would get a name in English letters.
 */
function scorerFor(match: SeasonMatch, language: Language): { player: string; minute: string } | null {
  const goal = match.live?.lastGoal;
  if (!goal) return null;
  const player = language === "he" ? PERSON_NAMES_HE[goal.player]?.full : goal.player;
  return player ? { player, minute: formatMinute(goal.minute, goal.addedMinute) } : null;
}

function goalMessage(match: SeasonMatch, language: Language, line: string, opponent: string) {
  const scorer = scorerFor(match, language);
  // Without the goal itself the side that scored is not known: the score speaks for itself.
  const forBarca = match.live?.lastGoal?.forBarca;
  const title =
    forBarca === undefined
      ? translate(language, "alerts.goal.title")
      : forBarca
        ? translate(language, "alerts.goal.titleBarca")
        : translate(language, "alerts.goal.titleOpponent", { opponent });
  const body = scorer
    ? translate(language, "alerts.goal.bodyScorer", { match: line, ...scorer })
    : translate(language, "alerts.goal.body", { match: line });
  return { title, body };
}

/** The notification for one match, in the reader's language, with the sides in the order the app shows them. */
export function alertMessage(kind: AlertKind, match: SeasonMatch, language: Language): AlertMessage {
  const { left, right, opponent, score } = matchSides(match, language, {
    barca: translate(language, "common.barca"),
    tbd: translate(language, "common.tbd"),
  });
  const line =
    (kind === "result" || kind === "goal") && score ? `${left.name} ${score} ${right.name}` : `${left.name} – ${right.name}`;
  const time = kickoffTime(match.kickoffAt, language) ?? "";
  const words =
    kind === "goal"
      ? goalMessage(match, language, line, opponent.name)
      : {
          title: translate(language, `alerts.${kind}.title`),
          body: translate(language, `alerts.${kind}.body`, { match: line, time }),
        };
  return {
    ...words,
    url: `/matches/${match.id}`,
    // One notification per match and kind: a repeat replaces the earlier one on the phone.
    tag: `${kind}-${match.id}`,
  };
}
