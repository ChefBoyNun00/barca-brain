import { newestPerOutlet, type NewsStory } from "./stories";

/**
 * The papers a story came from, as one quiet line of links, each to that paper's own report.
 * It replaced the "reported by" section (the coloured stand and the blocks by city) on 13 Dec:
 * Daniel found it pointless, but the story still credits and links its sources.
 */
export function SourceLinks({ story }: { story: NewsStory }) {
  const sources = newestPerOutlet(story.coverage);
  if (sources.length === 0) return null;
  return (
    <p className="ns-sources">
      {sources.map((article, index) => (
        <span key={article.id}>
          {index > 0 && " · "}
          <a href={article.url} target="_blank" rel="noreferrer">
            <bdi>{article.outlet}</bdi>
          </a>
        </span>
      ))}
    </p>
  );
}
