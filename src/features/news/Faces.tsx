import { DuoPhoto } from "@/components/DuoPhoto";
import { T } from "@/i18n/language";
import { Person } from "../insights/Person";
import { StoryLink } from "./StoryLink";
import { StoryHeadline } from "./StoryText";
import type { Face, NewsStory } from "./stories";

/** The players today's stories are about, by face. Each opens the story he is in. */
export function Faces({ faces }: { faces: Face<NewsStory>[] }) {
  return (
    <section className="nf-faces" aria-labelledby="nf-faces-title">
      <div className="nf-section-head">
        <h2 id="nf-faces-title" className="nf-section-title">
          <T k="news.faces" />
        </h2>
      </div>
      <ul className="nf-faces-row">
        {faces.map(({ player, story }) => (
          <li key={player.id}>
            <StoryLink story={story} className="nf-face">
              <DuoPhoto player={player} className="nf-face-photo" sizes="(min-width: 900px) 18rem, 60vw" />
              <span className="nf-face-words">
                <span className="nf-face-name">
                  <Person name={player.name} />
                </span>
                <span className="nf-face-headline" dir="auto">
                  <StoryHeadline story={story} />
                </span>
              </span>
            </StoryLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
