import type { NewsBriefing } from "@/domain/news";
import { T } from "@/i18n/language";
import { BriefingWords } from "./StoryText";

/** The whole morning in a few lines: Claude's briefing over every story read today. */
export function InBrief({ briefing }: { briefing: NewsBriefing }) {
  return (
    <section aria-labelledby="in-brief" className="nf-brief">
      <h2 id="in-brief" className="nf-section-title">
        <T k="news.inBrief" />
      </h2>
      <BriefingWords briefing={briefing} />
    </section>
  );
}
