import type { z } from "zod";
import { HIGHLIGHTLY } from "@/config/highlightly";
import { ProviderError, type MatchDetailsProvider } from "../types";
import { createHighlightlyFetchFromEnv, PROVIDER_NAME, type FetchHighlightly } from "./client";
import { hasBothTeams, mapMatchRoom } from "./mapper";
import { BoxScoreSchema, LineupsSchema, MatchDetailSchema, MatchListSchema } from "./schemas";

const isFinished = (state: string) => state.startsWith("Finished");

export function createHighlightlyProvider(
  fetchReply: FetchHighlightly = createHighlightlyFetchFromEnv(),
): MatchDetailsProvider {
  let requestsLeft: number | null = null;

  async function get<Schema extends z.ZodType>(
    path: string,
    params: Record<string, string | number>,
    schema: Schema,
  ): Promise<z.infer<Schema>> {
    const reply = await fetchReply(path, params);
    requestsLeft = reply.requestsLeft ?? requestsLeft;
    const parsed = schema.safeParse(reply.body);
    if (parsed.success) return parsed.data;
    throw new ProviderError(`Unrecognised response shape from ${path}`, {
      provider: PROVIDER_NAME,
      endpoint: path,
      params,
    });
  }

  return {
    name: PROVIDER_NAME,
    requestsLeft: () => requestsLeft,

    async listBarcaMatches(season) {
      const list = (side: "homeTeamId" | "awayTeamId") =>
        get("/matches", { [side]: HIGHLIGHTLY.teamId, season, limit: HIGHLIGHTLY.listLimit }, MatchListSchema);
      const home = await list("homeTeamId");
      const away = await list("awayTeamId");
      return [...home.data, ...away.data].map((match) => ({
        externalId: String(match.id),
        kickoffAt: match.date,
        barcaIsHome: match.homeTeam.id === HIGHLIGHTLY.teamId,
        finished: isFinished(match.state.description),
      }));
    },

    async getMatchRoom({ externalId, played, barcaNames }, warnings) {
      const lineups = await get(`/lineups/${externalId}`, {}, LineupsSchema);
      if (!played) {
        if (!hasBothTeams(lineups)) return null;
        return mapMatchRoom({ externalId, lineups, match: null, box: [], barcaNames }, warnings);
      }
      const [match] = await get(`/matches/${externalId}`, {}, MatchDetailSchema);
      const box = await get(`/box-score/${externalId}`, {}, BoxScoreSchema);
      return mapMatchRoom({ externalId, lineups, match: match ?? null, box, barcaNames }, warnings);
    },
  };
}
