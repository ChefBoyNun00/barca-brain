import type { DomainTeam } from "@/domain/football";
import { upsertCompetitionMatches, type CompetitionMatchRow } from "@/server/db/queries/competition-writes";
import { requireInternalId, upsertTeam } from "@/server/db/queries/ingest-writes";
import type { IngestJob } from "./types";

/**
 * Every match of each competition this season, all teams: the Insights page profiles Barça's next
 * opponents from these. One request per competition (football-data allows 10 a minute; with this
 * job a full ingest makes 8).
 */
export const competitionMatchesJob: IngestJob = {
  name: "competition-matches",
  requestCost: (target) => target.competitionIds.length,
  async run({ db, provider, target, season }) {
    let written = 0;
    // Each team plays many matches, so each is written once per run, not once per match.
    const teamIds = new Map<string, string>();
    const storeTeam = async (team: DomainTeam): Promise<string> => {
      const known = teamIds.get(team.externalId);
      if (known) return known;
      const id = await upsertTeam(db, provider.name, team);
      teamIds.set(team.externalId, id);
      return id;
    };

    for (const externalCompetitionId of target.competitionIds) {
      const competitionId = await requireInternalId(db, "competition", provider.name, externalCompetitionId);
      const fixtures = await provider.getCompetitionFixtures(externalCompetitionId, season);
      const rows: CompetitionMatchRow[] = [];
      for (const fixture of fixtures) {
        // A knockout tie listed before its teams are known says nothing about anyone yet.
        if (fixture.homeTeam === null || fixture.awayTeam === null) continue;
        rows.push({
          fixture,
          homeTeamId: await storeTeam(fixture.homeTeam),
          awayTeamId: await storeTeam(fixture.awayTeam),
        });
      }
      written += await upsertCompetitionMatches(db, provider.name, competitionId, rows);
    }
    return written;
  },
};
