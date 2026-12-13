import { connection } from "next/server";
import { PageHeader } from "@/components/PageHeader";
import { BACKDROPS } from "@/config/moments";
import { T } from "@/i18n/language";
import { SquadLeaders } from "../stats/SquadLeaders";
import { getSquadData } from "./get-squad-data";
import { SquadExplorer } from "./SquadExplorer";

/** Runs per request, so the squad always shows the latest ingested stats. */
export async function SquadPage() {
  await connection();
  const { now, squad, assistSource, stories, teamGoals } = await getSquadData();
  return (
    <div className="ov-page">
      <PageHeader moment={BACKDROPS.page.squad} title={<T k="squad.title" />} />
      <div className="ov-wrap ov-page-body ov-col">
        <SquadExplorer squad={squad} now={now} teamGoals={teamGoals} stories={stories} />
      </div>
      <SquadLeaders squad={squad} assistSource={assistSource} />
    </div>
  );
}
