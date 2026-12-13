"use client";

// TODO(debt): not shown since 13 Dec — StatCompare took its place on Insights — delete it (and stop the previews job) once Daniel keeps the numbers.
// Claude's written preview of one match, in the visitor's language. Shown only when that
// language's text exists: an English preview is never shown in Hebrew mode.

import type { MatchPreview } from "@/domain/brain";
import { useLanguage } from "@/i18n/language";
import { WithDate } from "./Words";

export function Read({ preview }: { preview: MatchPreview | undefined }) {
  const language = useLanguage();
  const text = preview ? (language === "he" ? preview.he : preview.en) : null;
  if (!preview || !text) return null;
  return (
    <article className="br-read">
      <h3 className="br-read-headline">{text.headline}</h3>
      <p className="br-read-standfirst">{text.standfirst}</p>
      <div className="br-read-body">
        {text.body.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
      <ul className="br-read-facts">
        {text.keyFacts.map((fact, index) => (
          <li key={index}>{fact}</li>
        ))}
      </ul>
      <p className="br-read-note">
        <WithDate k="brain.read.note" date={preview.createdAt} />
      </p>
    </article>
  );
}
