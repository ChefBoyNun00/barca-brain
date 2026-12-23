import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/PageHeader";
import { PageLoader } from "@/components/PageLoader";
import { SiteNav } from "@/components/SiteNav";
import { BACKDROPS } from "@/config/moments";
import { describeMatch } from "@/features/home/season-story";
import { LiveRefresh } from "@/features/live/LiveRefresh";
import { LiveScore } from "@/features/live/LiveScore";
import { hasMatchToWatch } from "@/features/live/watch-window";
import { getMatchRoomData } from "@/features/match-room/get-match-room-data";
import { MatchRoomView } from "@/features/match-room/MatchRoomView";
import { roomToShow } from "@/features/match-room/room-to-show";
import { MatchCard } from "@/features/matches/MatchCard";
import { MatchShare } from "@/features/matches/MatchShare";
import { getSeasonData } from "@/features/season/get-season-data";
import { T } from "@/i18n/language";

type Props = { params: Promise<{ id: string }> };

async function findMatch(id: string) {
  await connection();
  const { matches } = await getSeasonData();
  return matches.find((match) => match.id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const match = await findMatch(id);
  if (!match) return { title: "Match not found · Casa Barça" };
  return {
    title: `${describeMatch(match)} · Casa Barça`,
    openGraph: { images: [`/card/match/${id}`] },
  };
}

async function Detail({ params }: Props) {
  const { id } = await params;
  await connection();
  const data = await getMatchRoomData(id);
  if (!data) notFound();
  const now = new Date();
  return (
    <>
      {hasMatchToWatch([data.match], now) && <LiveRefresh shown={data.match.live?.updatedAt} />}
      {data.match.live ? (
        <LiveScore match={data.match} />
      ) : (
        <div className="share-match">
          <MatchCard match={data.match} index={0} showShare={false} />
        </div>
      )}
      <MatchRoomView
        match={data.match}
        room={roomToShow(data.room, data.match, now)}
        now={now}
      />
      <MatchShare match={data.match} />
    </>
  );
}

export default function MatchPage({ params }: Props) {
  return (
    <>
      <SiteNav />
      <main className="flex-1" data-ground="night">
        <div className="ov-page">
          <PageHeader moment={BACKDROPS.page.matches} title={<T k="room.kicker" />} />
          <div className="ov-wrap ov-page-body ov-col ov-room">
            <Suspense fallback={<PageLoader tone="night" />}>
              <Detail params={params} />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}
