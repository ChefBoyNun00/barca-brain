import { CUP_ROUNDS, CUPS } from "@/config/live";
import type { SeasonMatch } from "@/domain/home";
import type { Database } from "@/server/db/client";
import { getSeasonMatches, type TeamScope } from "@/server/db/queries/home";
import {
  findInternalId,
  requireInternalId,
  upsertCompetition,
  upsertFixture,
  upsertTeam,
} from "@/server/db/queries/ingest-writes";
import { fillTeamCrest, findCompetitionByName, linkExternalId, updateCupFixture } from "@/server/db/queries/live";
import { findFixtureFor } from "@/server/match-room/run-match-room";
import type { ListedBarcaMatch } from "@/server/providers/types";

export type CupSyncResult = { linked: number; added: string[]; updated: string[] };

const NOT_PLAYED: readonly SeasonMatch["status"][] = ["postponed", "cancelled"];

const cupOf = (match: ListedBarcaMatch) => CUPS.find((cup) => cup.leagueId === match.leagueId);

function cupState(match: ListedBarcaMatch) {
  const scored = match.finished && match.homeGoals !== null && match.awayGoals !== null;
  return {
    round: match.round === null ? null : (CUP_ROUNDS[match.round] ?? null),
    kickoffAt: match.kickoffAt,
    // Finished without a score is not a result yet: it stays "still to come" until the score is there.
    status: scored ? ("finished" as const) : match.calledOff ? ("postponed" as const) : ("scheduled" as const),
    homeGoals: scored ? match.homeGoals : null,
    awayGoals: scored ? match.awayGoals : null,
  };
}

/**
 * Links the provider's matches to our fixtures, and keeps the cup matches the main source does not
 * carry: new ones are added, and dates, rounds and results follow the feed. League and European
 * fixtures are only linked, never changed.
 */
export async function syncCups(deps: {
  database: Database;
  provider: string;
  scope: TeamScope;
  listed: readonly ListedBarcaMatch[];
}): Promise<CupSyncResult> {
  const { database, provider, scope, listed } = deps;
  const fixtures = await getSeasonMatches(database, scope);
  const result: CupSyncResult = { linked: 0, added: [], updated: [] };
  const cupNames: readonly string[] = CUPS.map((cup) => cup.name);

  await database.transaction(async (db) => {
    const link = async (match: ListedBarcaMatch, fixture: SeasonMatch) => {
      await linkExternalId(db, { entityType: "fixture", provider, externalId: match.externalId, internalId: fixture.id });
      if (fixture.opponent) {
        await linkExternalId(db, {
          entityType: "team",
          provider,
          externalId: match.opponent.externalId,
          internalId: fixture.opponent.id,
        });
        // No match is shown without the club's badge: a second-tier club in the Copa gets it from here.
        if (match.opponent.logoUrl) await fillTeamCrest(db, fixture.opponent.id, match.opponent.logoUrl);
      }
      result.linked += 1;
    };

    // League and European matches first: they teach us which club is which, by date and side rather
    // than by name, so a cup tie against the same club never makes a second copy of it.
    const others = fixtures.filter((fixture) => !cupNames.includes(fixture.competition) && !NOT_PLAYED.includes(fixture.status));
    for (const match of listed) {
      if (cupOf(match)) continue;
      const fixture = findFixtureFor(match, others);
      if (fixture) await link(match, fixture);
    }

    const barcaId = await requireInternalId(db, "team", scope.provider, scope.teamExternalId);
    for (const match of listed) {
      const cup = cupOf(match);
      if (!cup) continue;
      const state = cupState(match);
      const linkedId = await findInternalId(db, "fixture", provider, match.externalId);
      const known =
        fixtures.find((fixture) => fixture.id === linkedId) ??
        findFixtureFor(match, fixtures.filter((fixture) => fixture.competition === cup.name));
      if (known) {
        await link(match, known);
        await updateCupFixture(db, known.id, state);
        result.updated.push(match.externalId);
        continue;
      }
      if (match.calledOff) continue;

      const competition = { externalId: cup.leagueId, name: cup.name, type: "cup" as const, country: "Spain" };
      const existing = await findCompetitionByName(db, cup.name);
      if (existing) {
        await linkExternalId(db, { entityType: "competition", provider, externalId: cup.leagueId, internalId: existing });
      }
      const competitionId = existing ?? (await upsertCompetition(db, provider, competition));
      const opponent = { ...match.opponent, shortName: null };
      const opponentId =
        (await findInternalId(db, "team", provider, opponent.externalId)) ?? (await upsertTeam(db, provider, opponent));
      await upsertFixture(
        db,
        provider,
        {
          ...state,
          externalId: match.externalId,
          competition,
          season: scope.season,
          kickoffAt: match.kickoffAt.toISOString(),
          homeTeam: null,
          awayTeam: null,
          homeGoalsHalfTime: null,
          awayGoalsHalfTime: null,
          venue: null,
          referee: null,
        },
        {
          competitionId,
          homeTeamId: match.barcaIsHome ? barcaId : opponentId,
          awayTeamId: match.barcaIsHome ? opponentId : barcaId,
        },
      );
      result.added.push(match.externalId);
    }
  });
  return result;
}
