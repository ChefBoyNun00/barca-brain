"use client";

import { useState, useSyncExternalStore } from "react";
import { CONSENT_PURPOSES, DELETED_PARAM, PRIVACY_CHOICES_ID } from "@/config/privacy";
import { useT } from "@/i18n/language";
import { REFUSE_ALL, saveConsent, useConsent } from "./consent";
import { deleteMyData } from "./delete-my-data";
import "./privacy.css";

type Deleting = "idle" | "busy" | "error";

const never = () => () => {};
const justDeleted = () => new URLSearchParams(window.location.search).has(DELETED_PARAM);

/** On /privacy: each optional thing with its own switch, and one button that deletes everything. */
export function PrivacyChoices() {
  const t = useT();
  const consent = useConsent();
  const choices = typeof consent === "object" ? consent : REFUSE_ALL;
  const [deleting, setDeleting] = useState<Deleting>("idle");
  const deleted = useSyncExternalStore(never, justDeleted, () => false);

  async function onDelete() {
    setDeleting("busy");
    try {
      await deleteMyData();
      // A fresh load, so nothing already read into memory can be saved again.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/privacy?${DELETED_PARAM}=1#${PRIVACY_CHOICES_ID}`);
    } catch {
      setDeleting("error");
    }
  }

  return (
    <section id={PRIVACY_CHOICES_ID} className="choices" aria-labelledby="choices-title">
      <h2 id="choices-title" className="credits-heading">
        {t("choices.title")}
      </h2>
      <p>{t("choices.intro")}</p>
      {CONSENT_PURPOSES.map((purpose) => (
        <label key={purpose} className="choice">
          <input
            type="checkbox"
            checked={choices[purpose]}
            disabled={consent === "waiting"}
            onChange={(event) =>
              saveConsent({ visits: choices.visits, memory: choices.memory, [purpose]: event.target.checked })
            }
          />
          <span>
            <b>{t(`consent.${purpose}`)}</b>
            {t(`consent.${purpose}.note`)}
          </span>
        </label>
      ))}
      <p>{t("choices.deleteNote")}</p>
      <button type="button" className="ov-btn" disabled={deleting === "busy"} onClick={onDelete}>
        {t(deleting === "busy" ? "alerts.busy" : "choices.delete")}
      </button>
      <p role="status" className="choices-status">
        {deleting === "error" ? t("choices.deleteError") : deleted ? t("choices.deleted") : null}
      </p>
    </section>
  );
}
