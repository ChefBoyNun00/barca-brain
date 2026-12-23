"use client";

// More about one thing without leaving the scene: a panel that rises from the bottom of a phone, or opens
// in the middle of a wide screen. The browser's own dialog, so Escape, the back of the panel and
// the keyboard all behave.

import { useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import type { TextKey } from "@/i18n/dictionary";
import { useT } from "@/i18n/language";

export function Sheet({
  label,
  vars,
  trigger,
  triggerClass,
  children,
}: {
  /** The panel's title, and the button's name when it shows only an icon. */
  label: TextKey;
  vars?: Record<string, string | number>;
  trigger: ReactNode;
  triggerClass: string;
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={triggerClass}
        aria-haspopup="dialog"
        aria-label={t(label, vars)}
        onClick={() => dialog.current?.showModal()}
      >
        {trigger}
      </button>
      {/* data-no-swipe: a sideways finger in the panel does not change the page behind it. */}
      <dialog
        ref={dialog}
        className="iv-sheet"
        aria-labelledby={id}
        data-no-swipe
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
      >
        <div className="iv-sheet-in">
          <header>
            <h3 id={id} className="iv-sub">
              {t(label, vars)}
            </h3>
            <button type="button" className="iv-info" aria-label={t("common.close")} onClick={() => dialog.current?.close()}>
              <Icon name="close" />
            </button>
          </header>
          {children}
        </div>
      </dialog>
    </>
  );
}
