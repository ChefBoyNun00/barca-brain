// The Insights page, one screen you swipe through: the next match, the latest matches up close, the
// eleven in form, the title race, this season against the great ones, Barça against the league, and
// who wins them games. Results, tables and scorers come from football-data.org; expected
// goals, shots and ratings from Highlightly. Every number is read from our own database.

import { connection } from "next/server";
import { RUN_IN_MATCHES, UP_CLOSE_MATCHES, UP_CLOSE_MIN_MATCHES } from "@/config/insights";
import { LEGEND_FIRST, LEGEND_SEASONS } from "@/config/legends";
import { BACKDROPS } from "@/config/moments";
import type { SquadPlayer } from "@/domain/home";
import { T } from "@/i18n/language";
import { getAppDatabase } from "@/server/db/app-database";
import { getRemainingLeagueMatches } from "@/server/db/queries/brain";
import { getPlayedRooms } from "@/server/db/queries/match-room";
import { getSquad } from "@/server/db/queries/squad";
import { getCurrentTeamScope } from "@/server/db/team-scope";
import { getJersey } from "../../squad/jersey-data";
import { buildBreakdowns, type BrainData } from "../brain/build";
import { buildDossier } from "../brain/dossier";
import { pickFormXi, type FormXi } from "../brain/form-xi";
import { percentOf, seasonOutlook, type RemainingMatch } from "../brain/forecast";
import { leagueField } from "../brain/league-field";
import { loadBrainData } from "../brain/load";
import { buildUpClose } from "../brain/up-close";
import { matchPlayers } from "../faces";
import { shortNames } from "../pitch";
import { Deck, type DeckScene } from "./Deck";
import type { FormPlayer } from "./FormPitch";
import { InForm } from "./InForm";
import { LeagueLines } from "./LeagueLines";
import { Legends } from "./Legends";
import { NextMatch, nextWinChance } from "./NextMatch";
import { PageRoot } from "./PageRoot";
import { TitleRace, type RunInMatch } from "./TitleRace";
import { UpClose } from "./UpClose";
import { Winners } from "./Winners";

/** The only source whose match numbers and ratings this page uses: ratings from two sources never mix. */
const NUMBERS_FROM = "highlightly";

export async function InsightsPage() {
  await connection();
  const db = getAppDatabase();
  const scope = getCurrentTeamScope();
  const now = new Date();
  // A failed query throws to the app's error page, which offers a retry.
  const [data, squad, remaining] = await Promise.all([
    loadBrainData(db, scope),
    getSquad(db, scope),
    getRemainingLeagueMatches(db, scope.season),
  ]);
  const rooms = data
    ? await getPlayedRooms(
        db,
        NUMBERS_FROM,
        data.matches.map((match) => match.id),
        UP_CLOSE_MATCHES,
      )
    : new Map();
  const breakdowns = data ? buildBreakdowns(data, now) : [];
  const dossier = data ? buildDossier(data) : null;
  const latest = data ? buildUpClose(data.matches, rooms) : null;
  const close = latest && latest.matches.length >= UP_CLOSE_MIN_MATCHES ? latest : null;
  const xi = close ? pickFormXi(close.matches) : null;
  const leagueId = dossier?.league.competitionId ?? null;
  const outlook = data && leagueId ? seasonOutlook(data.results, remaining, leagueId, data.barcaId) : null;
  const runIn = data && leagueId ? runInOf(data, remaining, leagueId, now) : [];
  const lines = data && leagueId ? leagueField(data, leagueId) : [];

  const ours = dossier?.race.find((line) => line.isBarca)?.points ?? [];
  const best = xi && Math.max(...xi.eleven.map((place) => place.player.average));
  const star = dossier?.players[0];
  const lead = lines[0]?.barca;

  const photos = BACKDROPS.insights;
  const scenes: DeckScene[] = [
    {
      id: "next",
      label: "dossier.nav.next",
      figure: data ? nextWinChance(breakdowns, data) : null,
      moments: [photos.next],
      node:
        data && breakdowns.length > 0 ? (
          <NextMatch breakdowns={breakdowns} data={data} />
        ) : (
          <NothingNext started={dossier !== null} />
        ),
    },
  ];
  if (close) {
    const figure = `${close.goalsFor}–${close.goalsAgainst}`;
    scenes.push({ id: "close", label: "insights.nav.close", figure, moments: [photos.close], node: <UpClose close={close} /> });
  }
  if (close && xi && best) {
    scenes.push({
      id: "xi",
      label: "insights.xi.title",
      figure: best.toFixed(1),
      moments: [photos.xi],
      node: <InForm xi={xi} players={formPlayers(xi, squad)} matches={close.matches} />,
    });
  }
  if (dossier) {
    scenes.push({
      id: "title",
      label: "stage.nav.title",
      figure: outlook && percentOf(outlook.team.champion),
      moments: [photos.title],
      node: <TitleRace race={dossier.race} outlook={outlook} runIn={runIn} />,
    });
  }
  if (ours.length > 0) {
    scenes.push({
      id: "legends",
      label: "insights.legends.nav",
      figure: String(ours.at(-1)),
      moments: LEGEND_SEASONS.map((legend) => legend.moment),
      firstMoment: LEGEND_FIRST,
      node: <Legends season={seasonName(scope.season)} points={ours} />,
    });
  }
  if (lines.length > 0) {
    scenes.push({
      id: "rank",
      label: "insights.nav.rank",
      figure: lead ? `${lead.rank}/${lead.of}` : null,
      moments: [photos.rank],
      node: <LeagueLines lines={lines} />,
    });
  }
  if (dossier && star) {
    scenes.push({
      id: "players",
      label: "dossier.nav.players",
      figure: String(star.goals),
      moments: [photos.players],
      node: (
        <Winners
          players={dossier.players}
          squad={matchPlayers(
            dossier.players.map((player) => player.name),
            squad,
          )}
        />
      ),
    });
  }

  return (
    <PageRoot>
      <Deck title="nav.insights" scenes={scenes} />
    </PageRoot>
  );
}

/** 2026 → "2026/27" */
const seasonName = (year: number) => `${year}/${String((year + 1) % 100).padStart(2, "0")}`;

function NothingNext({ started }: { started: boolean }) {
  return (
    <>
      <h2 id="next-title" className="iv-title">
        <T k="dossier.next.title" />
      </h2>
      <p className="iv-thin">
        <T k={started ? "brain.hero.none" : "dossier.empty"} />
      </p>
    </>
  );
}

/** The shirt, the short name and the page of each player the eleven mentions. */
function formPlayers(xi: FormXi | null, squad: SquadPlayer[]): Record<string, FormPlayer> {
  if (!xi) return {};
  const names = [...xi.eleven.map((place) => place.player.name), ...(xi.next ? [xi.next.name] : [])];
  const known = matchPlayers(names, squad);
  const short = shortNames(names);
  const keeper = xi.eleven.find((place) => place.slot.id === "gk")?.player.name;
  return Object.fromEntries(
    names.map((name): [string, FormPlayer] => {
      const player = known.get(name);
      return [
        name,
        {
          jersey: getJersey(player ?? { name }),
          isKeeper: name === keeper,
          shortName: short.get(name) ?? name,
          href: player ? `/squad/${player.id}` : null,
        },
      ];
    }),
  );
}

/** Barça's next league matches with each opponent's place in the table. */
function runInOf(data: BrainData, remaining: RemainingMatch[], leagueId: string, now: Date): RunInMatch[] {
  const teams = new Map(
    data.results
      .filter((r) => r.competitionId === leagueId)
      .flatMap((r) => [r.home, r.away])
      .map((team) => [team.id, team]),
  );
  return (
    remaining
      // A match already kicked off may still be waiting for its result: it is not "coming up".
      .filter(
        (m) => m.competitionId === leagueId && m.kickoffAt > now && (m.homeId === data.barcaId || m.awayId === data.barcaId),
      )
      .flatMap((m) => {
        const isHome = m.homeId === data.barcaId;
        const opponent = teams.get(isHome ? m.awayId : m.homeId);
        if (!opponent) return [];
        const rank = data.standings.find((row) => row.competitionId === leagueId && row.teamId === opponent.id)?.rank ?? null;
        return [{ id: `${m.homeId}-${m.awayId}`, kickoffAt: m.kickoffAt, isHome, opponent, rank }];
      })
      .slice(0, RUN_IN_MATCHES)
  );
}
