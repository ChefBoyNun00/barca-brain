import { FOTMOB } from "@/config/match-room";
import type { FetchedMatchFacts } from "@/domain/match-stats";
import { ProviderError, type MatchStatsProvider } from "../types";
import { getFromFotmob, PROVIDER_NAME, type FetchFotmob } from "./client";
import { mapHeadToHead, mapMatchReport, mapTeamFixtures } from "./stats-mapper";
import { ReportDetailsSchema } from "./stats-schemas";

function shapeError(path: string, params: Record<string, string | number>) {
  return new ProviderError(`Unrecognised response shape from ${path}`, {
    provider: PROVIDER_NAME,
    endpoint: path,
    params,
  });
}

/**
 * Match reports from FotMob: one request for a team's list, then per played match its details
 * and its pass network (two requests), or only its details for an upcoming one.
 */
export function createFotmobStatsProvider(fetchFotmob: FetchFotmob = getFromFotmob): MatchStatsProvider {
  return {
    name: PROVIDER_NAME,
    barcaExternalId: String(FOTMOB.teamId),

    async listTeamMatches(teamExternalId) {
      const path = "/api/data/teams";
      const params = { id: teamExternalId, ccode3: FOTMOB.countryCode };
      const body = await fetchFotmob(path, params);
      try {
        return mapTeamFixtures(body, Number(teamExternalId));
      } catch {
        throw shapeError(path, params);
      }
    },

    async getMatchFacts({ matchExternalId, teamExternalId, played }, warnings) {
      const path = "/api/data/matchDetails";
      const params = { matchId: matchExternalId, ccode3: FOTMOB.countryCode };
      const details = ReportDetailsSchema.safeParse(await fetchFotmob(path, params));
      if (!details.success) throw shapeError(path, params);
      const teamId = Number(teamExternalId);
      const facts: FetchedMatchFacts = { report: null, headToHead: null };

      if (played) {
        // The pass network is a separate address. Without it the report simply has no shape.
        let network: unknown = null;
        try {
          network = await fetchFotmob("/api/data/passNetwork", { matchId: matchExternalId });
        } catch {
          warnings.push(`FotMob match ${matchExternalId}: no pass network`);
        }
        facts.report = mapMatchReport(details.data, network, teamId, warnings);
      }

      const { h2h } = details.data.content;
      if (h2h !== undefined && h2h !== null) {
        try {
          facts.headToHead = mapHeadToHead(h2h, teamId);
        } catch {
          warnings.push(`FotMob match ${matchExternalId}: could not read head-to-head`);
        }
      }
      return facts;
    },
  };
}
