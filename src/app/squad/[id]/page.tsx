import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { DataTabTitle } from "@/components/TabTitle";
import { PERSON_NAMES_HE } from "@/config/names-he";
import { withBrand } from "@/i18n/page-titles";
import { PLAYER_STORIES_LIMIT } from "@/config/news";
import { findPlayerStories } from "@/features/news/stories";
import { getSquadData } from "@/features/squad/get-squad-data";
import { PlayerView } from "@/features/squad/PlayerView";
import { sortSquad } from "@/features/squad/squad-stats";

type Props = { params: Promise<{ id: string }> };

/** The player, and the players on either side by shirt number. */
async function findPlayer(id: string) {
  await connection();
  const { squad, ...rest } = await getSquadData();
  const ordered = sortSquad(squad, "number");
  const index = ordered.findIndex((player) => player.id === id);
  const player = ordered[index];
  if (!player) return null;
  const beside = (step: number) => ordered[(index + step + ordered.length) % ordered.length] ?? player;
  return { ...rest, player, previous: beside(-1), next: beside(1) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const player = (await findPlayer(id))?.player;
  if (!player) return { title: "Player not found · Casa Barça" };
  return { title: `${player.name} · Casa Barça`, openGraph: { images: [`/card/player/${id}`] } };
}

async function Detail({ params }: Props) {
  const { id } = await params;
  const found = await findPlayer(id);
  if (!found) notFound();
  const { player, now, teamGoals, stories, previous, next } = found;
  return (
    <>
      <DataTabTitle
        titles={{ en: withBrand(player.name), he: withBrand(PERSON_NAMES_HE[player.name]?.full ?? player.name) }}
      />
      <PlayerView
        player={player}
        now={now}
        teamGoals={teamGoals}
        stories={findPlayerStories(stories, player.name, PLAYER_STORIES_LIMIT)}
        previous={previous}
        next={next}
      />
    </>
  );
}

export default function PlayerPage({ params }: Props) {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <Suspense fallback={<PageLoader />}>
          <Detail params={params} />
        </Suspense>
      </main>
    </>
  );
}
