"use client";

import { DISPLAY_OPTIONS_ID, DISPLAY_SWITCHES, TEXT_SIZES } from "@/config/accessibility";
import { useT } from "@/i18n/language";
import { DEFAULT_DISPLAY } from "./display";
import { saveDisplay, useDisplay } from "./use-display";

/** The display options on /accessibility. Every change shows at once and is kept in this browser. */
export function DisplayPanel() {
  const t = useT();
  const options = useDisplay();
  return (
    <section id={DISPLAY_OPTIONS_ID} className="display-panel" aria-labelledby="display-title">
      <h2 id="display-title" className="credits-heading">
        {t("display.title")}
      </h2>
      <p>{t("display.intro")}</p>
      <fieldset className="display-sizes">
        <legend>{t("display.text")}</legend>
        {TEXT_SIZES.map((size) => (
          <label key={size}>
            <input
              type="radio"
              name="text-size"
              checked={options.text === size}
              onChange={() => saveDisplay({ ...options, text: size })}
            />
            <bdi>{size}%</bdi>
          </label>
        ))}
      </fieldset>
      {DISPLAY_SWITCHES.map((name) => (
        <label key={name} className="display-switch">
          <input
            type="checkbox"
            checked={options[name]}
            onChange={(event) => saveDisplay({ ...options, [name]: event.target.checked })}
          />
          {t(`display.${name}`)}
        </label>
      ))}
      <button type="button" className="ov-btn" onClick={() => saveDisplay(DEFAULT_DISPLAY)}>
        {t("display.reset")}
      </button>
    </section>
  );
}
