import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getStoryData } from "./get-story-data";
import { StoryView } from "./StoryView";

/** Loads one story. An address that is not a story gets the 404 page. */
export async function StoryPage({ topic }: { topic: string }) {
  await connection();
  const data = await getStoryData(topic);
  if (!data) notFound();
  return <StoryView {...data} />;
}
