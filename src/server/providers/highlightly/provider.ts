import type { z } from "zod";
import { HIGHLIGHTLY } from "@/config/highlightly";
import { LIVE_TEAM_SHEET_TRIES } from "@/config/live";
import { ProviderError, type MatchDetailsProvider } from "../types";
import { createHighlightlyFetchFromEnv, PROVIDER_NAME, type FetchHighlightly } from "./client";
import { hasBothTeams, mapLiveMatch, mapMatchRoom, readPhase, readScore } from "./mapper";
import { BoxScoreSchema, LineupsSchema, MatchDetailSchema, MatchListSchema } from "./schemas";

export function createHighlightlyProvider(
  fetchReply: FetchHighlightly = createHighlightlyFetchFromEnv(),
): MatchDetailsProvider {
  let requestsLeft: number | null = null;
  const teamSheets = new Map<string, z.infer<typeof LineupsSchema>>();
  const teamSheetTries = new Map<string, number>();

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
      return [...home.data, ...away.data].map((match) => {
        const barcaIsHome = match.homeTeam.id === HIGHLIGHTLY.teamId;
        const opponent = barcaIsHome ? match.awayTeam : match.homeTeam;
        const phase = readPhase(match.state.description);
        const score = readScore(match.state.score?.current);
        return {
          externalId: String(match.id),
          kickoffAt: match.date,
          barcaIsHome,
          finished: phase === "finished",
          calledOff: phase === "called-off",
          leagueId: match.league ? String(match.league.id) : null,
          round: match.round?.trim() || null,
          opponent: { externalId: String(opponent.id), name: opponent.name, logoUrl: opponent.logo ?? null },
          homeGoals: score?.home ?? null,
          awayGoals: score?.away ?? null,
        };
      });
    },

    async getMatchRoom({ externalId, played, barcaNames }, warnings) {
      const lineups = await get(`/lineups/${externalId}`, {}, LineupsSchema);
      if (!played) {
        if (!hasBothTeams(lineups)) return null;
        teamSheets.set(externalId, lineups);
        return mapMatchRoom({ externalId, lineups, match: null, box: [], barcaNames }, warnings);
      }
      const [match] = await get(`/matches/${externalId}`, {}, MatchDetailSchema);
      const box = await get(`/box-score/${externalId}`, {}, BoxScoreSchema);
      return mapMatchRoom({ externalId, lineups, match: match ?? null, box, barcaNames }, warnings);
    },

    async getLiveMatch({ externalId, barcaNames }, warnings) {
      const [match] = await get(`/matches/${externalId}`, {}, MatchDetailSchema);
      if (!match) throw new Error(`Highlightly match ${externalId} came back empty`);
      const known = teamSheets.get(externalId);
      const noTeams = (team: { id: number }) => ({ id: team.id, initialLineup: [], substitutes: [] });
      let lineups = known ?? { homeTeam: noTeams(match.homeTeam), awayTeam: noTeams(match.awayTeam) };
      const tries = teamSheetTries.get(externalId) ?? 0;
      if (!known && tries < LIVE_TEAM_SHEET_TRIES) {
        teamSheetTries.set(externalId, tries + 1);
        try {
          const fetched = await get(`/lineups/${externalId}`, {}, LineupsSchema);
          lineups = fetched;
          if (hasBothTeams(fetched)) teamSheets.set(externalId, fetched);
        } catch (error) {
          // The score matters more than the team sheets: show it, and ask again next time.
          warnings.push(error instanceof Error ? error.message : String(error));
        }
      }
      return mapLiveMatch(match, mapMatchRoom({ externalId, lineups, match, box: [], barcaNames }, warnings));
    },
  };
}
