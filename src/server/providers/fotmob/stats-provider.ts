import { FOTMOB } from "@/config/match-room";
import type { FetchedMatchFacts } from "@/domain/match-stats";
import { ProviderError, type MatchStatsProvider } from "../types";
import { getFromFotmob, PROVIDER_NAME, type FetchFotmob } from "./client";
import { mapMatchDetails } from "./mapper";
import { MatchDetailsSchema } from "./schemas";
import { mapHeadToHead, mapMatchStats, mapTeamFixtures } from "./stats-mapper";
import { MatchExtrasSchema } from "./stats-schemas";

function shapeError(path: string, params: Record<string, string | number>) {
  return new ProviderError(`Unrecognised response shape from ${path}`, {
    provider: PROVIDER_NAME,
    endpoint: path,
    params,
  });
}

/** Team numbers for Barça's matches: one request for the list, one per match after that. */
export function createFotmobStatsProvider(
  fetchFotmob: FetchFotmob = getFromFotmob,
): MatchStatsProvider {
  return {
    name: PROVIDER_NAME,

    async listBarcaMatches() {
      const path = "/api/data/teams";
      const params = { id: FOTMOB.teamId, ccode3: FOTMOB.countryCode };
      const body = await fetchFotmob(path, params);
      try {
        return mapTeamFixtures(body);
      } catch {
        throw shapeError(path, params);
      }
    },

    async getMatchFacts(externalId, warnings) {
      const path = "/api/data/matchDetails";
      const params = { matchId: externalId, ccode3: FOTMOB.countryCode };
      const body = await fetchFotmob(path, params);
      const details = MatchDetailsSchema.safeParse(body);
      const extras = MatchExtrasSchema.safeParse(body);
      if (!details.success || !extras.success) throw shapeError(path, params);

      const room = mapMatchDetails(details.data, warnings);
      const facts: FetchedMatchFacts = { stats: null, headToHead: null };
      const { stats, h2h } = extras.data.content;
      if (stats !== undefined && stats !== null) {
        try {
          facts.stats = mapMatchStats(stats, room);
        } catch {
          warnings.push(`FotMob match ${externalId}: could not read stats`);
        }
      }
      if (h2h !== undefined && h2h !== null) {
        try {
          facts.headToHead = mapHeadToHead(h2h);
        } catch {
          warnings.push(`FotMob match ${externalId}: could not read head-to-head`);
        }
      }
      return facts;
    },
  };
}
