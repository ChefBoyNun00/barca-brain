import { getSeasonData } from "@/features/season/get-season-data";
import { getAppDatabase } from "@/server/db/app-database";
import { getLiveRoom } from "@/server/db/queries/live";
import { getMatchRoom } from "@/server/db/queries/match-room";

/** One match and its room. Null when the id is not one of this season's matches. */
export async function getMatchRoomData(id: string) {
  const { matches } = await getSeasonData();
  const match = matches.find((candidate) => candidate.id === id);
  if (!match) return null;
  // Only ids from our own fixtures reach the query, so a made-up id never touches the database.
  const db = getAppDatabase();
  const [saved, live] = await Promise.all([getMatchRoom(db, match.id), getLiveRoom(db, match.id)]);
  // The newer of the two: the live reading during and just after the match, then the full details.
  const room = live && (!saved || live.updatedAt > saved.updatedAt) ? live : saved;
  return { match, room };
}
