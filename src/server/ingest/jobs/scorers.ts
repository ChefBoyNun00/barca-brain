import type { DomainScorer } from "@/domain/football";
import { replaceCompetitionScorers } from "@/server/db/queries/competition-writes";
import {
  requireInternalId,
  upsertPlayer,
  upsertPlayerSeasonStats,
  upsertSquadMembership,
  upsertTeam,
} from "@/server/db/queries/ingest-writes";
import type { IngestJob } from "./types";

export const scorersJob: IngestJob = {
  name: "scorers",
  requestCost: (target) => target.competitionIds.length,
  async run({ db, provider, target, season }) {
    const teamId = await requireInternalId(db, "team", provider.name, target.teamId);
    const teamIds = new Map<string, string>([[target.teamId, teamId]]);
    let written = 0;

    for (const externalCompetitionId of target.competitionIds) {
      const competitionId = await requireInternalId(
        db,
        "competition",
        provider.name,
        externalCompetitionId,
      );
      const scorers = await provider.getSeasonScorers(externalCompetitionId, season);

      for (const scorer of scorers.filter((row) => row.team.externalId === target.teamId)) {
        // A scorer who left the club is missing from the squad, so this may create them.
        const playerId = await upsertPlayer(db, provider.name, scorer.player);
        await upsertSquadMembership(db, {
          playerId,
          teamId,
          season,
          shirtNumber: scorer.player.shirtNumber,
        });
        await upsertPlayerSeasonStats(db, { playerId, teamId, competitionId, season, scorer });
        written += 1;
      }

      // Every other team's scorers come in the same reply, so storing them costs no request: the
      // Insights page names each opponent's danger man from these.
      const everyone: { scorer: DomainScorer; teamId: string }[] = [];
      for (const scorer of scorers) {
        const known = teamIds.get(scorer.team.externalId);
        const scorerTeamId = known ?? (await upsertTeam(db, provider.name, scorer.team));
        teamIds.set(scorer.team.externalId, scorerTeamId);
        everyone.push({ scorer, teamId: scorerTeamId });
      }
      written += await replaceCompetitionScorers(db, provider.name, { competitionId, season }, everyone);
    }
    return written;
  },
};
