"use client";

import { BARCA_CREST_URL } from "@/config/display";
import { FOTMOB_SHOWN, ISRAEL_TV_CHANNELS } from "@/config/match-room";
import type { SeasonMatch } from "@/domain/home";
import type {
  Absence,
  LineupPlayer,
  MatchEventKind,
  MatchRoom,
  MatchRoomEvent,
  TeamSheet,
} from "@/domain/match-room";
import type { TextKey } from "@/i18n/dictionary";
import { useLanguage, useT } from "@/i18n/language";
import { Crest } from "../insights/Face";
import { personName } from "../insights/Person";
import { displayCompetition, displayRound, displayTeam, formatKickoff, formatUpdatedAgo } from "../home/format";
import { formatExpectedReturn, formatMinute } from "./format";
import { MatchNumbers } from "./MatchNumbers";

const EVENT_LABELS: Record<MatchEventKind, TextKey> = {
  goal: "room.event.goal",
  "penalty-goal": "room.event.penalty-goal",
  "own-goal": "room.event.own-goal",
  yellow: "room.event.yellow",
  red: "room.event.red",
  "missed-penalty": "room.event.missed-penalty",
};

const REASON_LABELS: Record<Absence["reason"], TextKey> = {
  injury: "room.reason.injury",
  suspension: "room.reason.suspension",
  other: "room.reason.other",
};

/** A team as this page names it: always with its badge. */
type RoomTeam = { name: string; crestUrl: string | null };

const formatRating = (rating: number) => rating.toFixed(1);

function Facts({ match, room }: { match: SeasonMatch; room: MatchRoom | null }) {
  const t = useT();
  const language = useLanguage();
  const channel = ISRAEL_TV_CHANNELS[match.competition]?.[language] ?? null;
  const competition = [displayCompetition(match.competition, language), displayRound(match.round, language)]
    .filter(Boolean)
    .join(" · ");
  const rows: { label: TextKey; value: string; latin?: boolean }[] = [
    { label: "room.kickoff", value: formatKickoff(match.kickoffAt, language) },
    { label: "room.competition", value: competition },
  ];
  if (channel) rows.push({ label: "room.watch", value: channel });
  if (room?.stadium) rows.push({ label: "room.stadium", value: room.stadium, latin: true });
  if (room?.referee) rows.push({ label: "room.referee", value: room.referee, latin: true });

  return (
    <dl className="room-facts" aria-label={t("room.facts")}>
      {rows.map(({ label, value, latin }) => (
        <div key={label} className="room-fact" data-fact={label}>
          <dt>{t(label)}</dt>
          <dd>{latin ? <bdi>{value}</bdi> : value}</dd>
        </div>
      ))}
    </dl>
  );
}

function EventMarker({ kind }: { kind: MatchEventKind }) {
  return <span aria-hidden="true" className="room-marker" data-kind={kind} />;
}

function Events({
  events,
  room,
  barcaTeam,
  opponentTeam,
}: {
  events: MatchRoomEvent[];
  room: MatchRoom;
  barcaTeam: RoomTeam;
  opponentTeam: RoomTeam;
}) {
  const t = useT();
  const language = useLanguage();
  const best = room.playerOfTheMatch;
  return (
    <section className="room-section" aria-labelledby="room-events-title">
      <h2 id="room-events-title" className="nw-section-title">
        {t("room.events")}
      </h2>
      {best && (
        <p className="room-potm" data-side={best.forBarca ? "barca" : "opponent"}>
          <span className="room-potm-label">{t("room.potm")}</span>
          <bdi className="room-potm-name">{personName(best.name, language)}</bdi>
          {best.rating !== null && (
            <span className="room-rating">{t("room.rating", { rating: formatRating(best.rating) })}</span>
          )}
        </p>
      )}
      {events.length === 0 ? (
        <p className="section-note">{t("room.noEvents")}</p>
      ) : (
        <ol className="room-events">
          {events.map((event, index) => (
            <li key={index} className="room-event" data-side={event.forBarca ? "barca" : "opponent"}>
              <bdi dir="ltr" className="room-minute">
                {formatMinute(event.minute, event.addedMinute)}
              </bdi>
              <EventMarker kind={event.kind} />
              <span className="room-event-text">
                <bdi className="room-event-player">{personName(event.player, language)}</bdi>
                <span className="room-event-kind">
                  {t(EVENT_LABELS[event.kind])} · <bdi>{(event.forBarca ? barcaTeam : opponentTeam).name}</bdi>
                </span>
              </span>
              <Crest url={(event.forBarca ? barcaTeam : opponentTeam).crestUrl} size={28} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * FotMob draws the goalkeeper at the top, attacking down. We draw Barça attacking up the screen,
 * which is the same picture turned half a circle, so both axes flip and left-backs stay on the left.
 * The margins keep names at the touchlines inside the pitch.
 */
const pitchPosition = ({ x, y }: { x: number; y: number }) => ({
  left: `${6 + (1 - x) * 88}%`,
  top: `${4 + (1 - y) * 92}%`,
});

/** Barça's eleven on a pitch. It stays left to right in Hebrew, because a pitch has a real left. */
/** Each man gets an equal share of his row, so long names wrap instead of covering a neighbour. */
function shareOfRow(player: LineupPlayer, players: LineupPlayer[]): string {
  const row = players.filter((other) => other.pitch?.y === player.pitch?.y).length;
  return `${Math.min(28, 85 / row)}%`;
}

function Pitch({ players, label }: { players: LineupPlayer[]; label: string }) {
  const language = useLanguage();
  return (
    <ol className="room-pitch" dir="ltr" aria-label={label}>
      {players.map((player) =>
        player.pitch ? (
          <li key={player.name} className="room-pitch-player" style={{ ...pitchPosition(player.pitch), width: shareOfRow(player, players) }}>
            <span className="room-pitch-shirt" aria-hidden="true">
              {player.shirtNumber ?? ""}
            </span>
            <bdi className="room-pitch-name">{personName(player.name, language)}</bdi>
          </li>
        ) : null,
      )}
    </ol>
  );
}

function PlayerRow({ player }: { player: LineupPlayer }) {
  const t = useT();
  const language = useLanguage();
  const changes = [
    player.subbedOnAt !== null ? t("room.cameOn", { minute: formatMinute(player.subbedOnAt, null) }) : null,
    player.subbedOffAt !== null ? t("room.wentOff", { minute: formatMinute(player.subbedOffAt, null) }) : null,
  ].filter(Boolean);
  return (
    <li className="room-player">
      <span className="room-player-number">{player.shirtNumber ?? ""}</span>
      <span className="room-player-name">
        <bdi>{personName(player.name, language)}</bdi>
        {player.isCaptain && (
          <abbr className="room-captain" title={t("room.captain")}>
            {t("room.captainShort")}
          </abbr>
        )}
        {changes.length > 0 && <span className="room-player-change">{changes.join(" · ")}</span>}
      </span>
      {player.rating !== null && <span className="room-rating">{formatRating(player.rating)}</span>}
    </li>
  );
}

function TeamHeading({ team }: { team: RoomTeam }) {
  return (
    <h3 className="room-team-name">
      <Crest url={team.crestUrl} size={32} />
      <bdi>{team.name}</bdi>
    </h3>
  );
}

function TeamColumn({ team, sheet, isBarca }: { team: RoomTeam; sheet: TeamSheet; isBarca: boolean }) {
  const t = useT();
  return (
    <div className="room-team" data-side={isBarca ? "barca" : "opponent"}>
      <TeamHeading team={team} />
      <p className="room-team-meta">
        {[
          sheet.formation ? t("room.formation", { formation: sheet.formation }) : null,
          sheet.coach ? t("room.coach", { name: sheet.coach }) : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <ol className="room-players">
        {sheet.starters.map((player) => (
          <PlayerRow key={player.name} player={player} />
        ))}
      </ol>
      {sheet.bench.length > 0 && (
        <>
          <h4 className="room-bench-title">{t("room.bench")}</h4>
          <ol className="room-players room-players-bench">
            {sheet.bench.map((player) => (
              <PlayerRow key={player.name} player={player} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function Lineups({
  room,
  kickedOff,
  barcaTeam,
  opponentTeam,
}: {
  room: MatchRoom;
  kickedOff: boolean;
  barcaTeam: RoomTeam;
  opponentTeam: RoomTeam;
}) {
  const t = useT();
  const { barca, opponent, lineupKind } = room;
  const hasTeams =
    barca !== null && opponent !== null && barca.starters.length > 0 && opponent.starters.length > 0;
  const showPitch =
    hasTeams && barca.starters.length === 11 && barca.starters.every((player) => player.pitch !== null);

  // FotMob fills the team sheets with its own guess days before the teams are named.
  const predicted = hasTeams && lineupKind === "predicted";

  let body: React.ReactNode;
  if (hasTeams) {
    body = (
      <>
        {showPitch && (
          <Pitch players={barca.starters} label={t("room.pitch", { team: barcaTeam.name })} />
        )}
        <div className="room-teams">
          <TeamColumn team={barcaTeam} sheet={barca} isBarca />
          <TeamColumn team={opponentTeam} sheet={opponent} isBarca={false} />
        </div>
      </>
    );
  } else if (!kickedOff && barca !== null) {
    body = <p className="section-note">{t("room.lineupsPending")}</p>;
  } else {
    body = <p className="section-note">{t("room.sectionMissing")}</p>;
  }

  return (
    <section className="room-section" aria-labelledby="room-lineups-title">
      <h2 id="room-lineups-title" className="nw-section-title">
        {t(predicted ? "room.lineupsPredicted" : "room.lineups")}
      </h2>
      {predicted && <p className="section-note">{t("room.lineupsPredictedNote")}</p>}
      {body}
    </section>
  );
}

function AbsenceList({ team, absences }: { team: RoomTeam; absences: Absence[] }) {
  const t = useT();
  const language = useLanguage();
  return (
    <div className="room-team">
      <TeamHeading team={team} />
      {absences.length === 0 ? (
        <p className="section-note">{t("room.noneMissing")}</p>
      ) : (
        <ul className="room-absences">
          {absences.map((absence) => (
            <li key={absence.name} className="room-absence">
              <bdi className="room-absence-name">{personName(absence.name, language)}</bdi>
              <span className="room-absence-reason" data-reason={absence.reason}>
                {t(REASON_LABELS[absence.reason])}
              </span>
              <span className="room-absence-return">
                {formatExpectedReturn(absence.expectedReturn, language)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Missing({ room, barcaTeam, opponentTeam }: { room: MatchRoom; barcaTeam: RoomTeam; opponentTeam: RoomTeam }) {
  const t = useT();
  const ours = room.barca?.absences ?? null;
  const theirs = room.opponent?.absences ?? null;
  // Not told who is missing: say nothing, rather than "nobody".
  if (ours === null && theirs === null) return null;
  return (
    <section className="room-section" aria-labelledby="room-missing-title">
      <h2 id="room-missing-title" className="nw-section-title">
        {t("room.missing")}
      </h2>
      <div className="room-teams">
        {ours && <AbsenceList team={barcaTeam} absences={ours} />}
        {theirs && <AbsenceList team={opponentTeam} absences={theirs} />}
      </div>
    </section>
  );
}

/**
 * Everything about one match in one place: when and where to watch, who is missing, the
 * lineups, and afterwards what happened. Before kickoff the team news comes first.
 */
export function MatchRoomView({ match, room, now }: { match: SeasonMatch; room: MatchRoom | null; now: Date }) {
  const t = useT();
  const language = useLanguage();
  const barcaTeam: RoomTeam = { name: t("common.barca"), crestUrl: BARCA_CREST_URL };
  const opponentTeam: RoomTeam = {
    name: match.opponent ? displayTeam(match.opponent.name, language) : t("common.tbd"),
    crestUrl: match.opponent?.logoUrl ?? null,
  };
  const kickedOff = now.getTime() >= match.kickoffAt.getTime();

  if (room === null) {
    return (
      <div className="room">
        <Facts match={match} room={null} />
        {/* With FotMob switched off no team news is coming, so it would promise something false. */}
        {FOTMOB_SHOWN && (
          <p className="room-empty">{t(kickedOff ? "room.emptyPast" : "room.emptyUpcoming")}</p>
        )}
      </div>
    );
  }

  const events = room.events;
  const eventsSection = kickedOff ? (
    events === null ? (
      <section className="room-section" aria-labelledby="room-events-title">
        <h2 id="room-events-title" className="nw-section-title">
          {t("room.events")}
        </h2>
        <p className="section-note">{t("room.sectionMissing")}</p>
      </section>
    ) : (
      <Events events={events} room={room} barcaTeam={barcaTeam} opponentTeam={opponentTeam} />
    )
  ) : null;
  const lineups = <Lineups room={room} kickedOff={kickedOff} barcaTeam={barcaTeam} opponentTeam={opponentTeam} />;
  const missing = <Missing room={room} barcaTeam={barcaTeam} opponentTeam={opponentTeam} />;

  return (
    <div className="room">
      <Facts match={match} room={room} />
      {kickedOff ? (
        <>
          {eventsSection}
          {room.stats && <MatchNumbers stats={room.stats} opponentCrest={opponentTeam.crestUrl} />}
          {lineups}
          {missing}
        </>
      ) : (
        <>
          {missing}
          {lineups}
        </>
      )}
      <p className="room-source">
        {t(room.source === "highlightly" ? "room.sourceHighlightly" : "room.source")} {formatUpdatedAgo(room.updatedAt, now, language)}.
      </p>
    </div>
  );
}
