"use client";

// Tap a card, read the detail. The detail is rendered on the server inside a <dialog>; these two
// pieces only open and close it. A native modal dialog gives us the hard parts for free: focus
// moves in and back out, Escape closes it, and the page behind can't be clicked or read aloud.
// On phones the dialog is a sheet rising from the bottom; on wider screens, a centred panel.

import { useRef, type ReactNode } from "react";
import { useT } from "@/i18n/language";

/** A button that opens the sheet with id `target`. Any number of buttons can open one sheet. */
export function SheetButton({
  target,
  className,
  label,
  children,
}: {
  target: string;
  className?: string;
  /** Screen-reader name, when the visible content (a face, say) isn't a name on its own. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-controls={target}
      aria-label={label}
      onClick={() => {
        const sheet = document.getElementById(target);
        if (sheet instanceof HTMLDialogElement && !sheet.open) sheet.showModal();
      }}
    >
      {children}
    </button>
  );
}

export function Sheet({
  id,
  title,
  kicker,
  picture,
  children,
}: {
  id: string;
  title: ReactNode;
  kicker?: ReactNode;
  /** A photo or crest beside the title. */
  picture?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      id={id}
      ref={ref}
      className="ins-sheet"
      aria-labelledby={`${id}-title`}
      // A click on the dim area around the panel lands on the dialog itself: close.
      onClick={(event) => {
        if (event.target === ref.current) ref.current.close();
      }}
    >
      <div className="ins-sheet-panel">
        <header className="ins-sheet-head">
          {picture}
          <div className="ins-sheet-titles">
            {kicker && <p className="ins-sheet-kicker">{kicker}</p>}
            <h2 id={`${id}-title`} className="ins-sheet-title">
              {title}
            </h2>
          </div>
          <button type="button" className="ins-sheet-close" onClick={() => ref.current?.close()} aria-label={t("nav.close")}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 5 L15 15 M15 5 L5 15" />
            </svg>
          </button>
        </header>
        <div className="ins-sheet-body">{children}</div>
      </div>
    </dialog>
  );
}
