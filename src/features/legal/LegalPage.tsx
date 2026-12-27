"use client";

import { LEGAL_UPDATED, type LegalPageText } from "@/config/legal";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/config/site";
import { useLanguage, useT } from "@/i18n/language";

/**
 * One small-print page (privacy, terms, accessibility) in the visitor's language. The words live
 * in src/config/legal.ts. The operator and contact lines stay hidden
 * until OPERATOR_NAME and CONTACT_EMAIL are filled in.
 */
export function LegalPage({ text }: { text: LegalPageText }) {
  const language = useLanguage();
  const t = useT();
  return (
    <article className="legal">
      <h1 className="section-title">{text.title[language]}</h1>
      <p className="legal-updated">
        {t("legal.updated")} {LEGAL_UPDATED[language]}
      </p>
      <p className="legal-intro">{text.intro[language]}</p>

      {text.sections.map((section) => (
        <section key={section.heading.en}>
          <h2 className="credits-heading">{section.heading[language]}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.en}>{paragraph[language]}</p>
          ))}
          {section.items && (
            <ul>
              {section.items.map((item) => (
                <li key={item.en}>{item[language]}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {OPERATOR_NAME && (
        <p className="legal-contact">
          {t("legal.operator")} <bdi>{OPERATOR_NAME}</bdi>
        </p>
      )}
      {CONTACT_EMAIL && (
        <p className="legal-contact">
          {text.contact[language]}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">
            {CONTACT_EMAIL}
          </a>
        </p>
      )}
    </article>
  );
}
