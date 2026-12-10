"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Icon } from "@/components/Icon";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ASK_IS_OPEN } from "@/config/ai";
import { BARCA_CREST_URL } from "@/config/display";
import { useT } from "@/i18n/language";
import { AskSoon } from "./AskSoon";
import { suggestionsFor } from "./page-suggestions";

// Downloaded only when someone first opens the panel: the chat and its answer formatting
// (Markdown) are about a fifth of the script every page would otherwise load.
const AskChat = dynamic(() => import("./AskChat").then((module) => module.AskChat));

function Drawer() {
  const pathname = usePathname();
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const [everOpened, setEverOpened] = useState(false);

  // The chat is only rendered once someone opens it, then kept, so the conversation survives
  // moving between pages and closing the panel.
  const open = () => {
    setEverOpened(true);
    dialog.current?.showModal();
  };

  useEffect(() => {
    // Moving to another page closes the panel, so it never covers what you just chose.
    dialog.current?.close();
  }, [pathname]);

  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) dialog.current?.close();
  };

  if (pathname.startsWith("/ask")) return null;

  return (
    <>
      <button type="button" className="ask-launch" onClick={open}>
        <Image src={BARCA_CREST_URL} alt="" width={28} height={28} unoptimized />
        <span>
          {t("ask.launch")}
          {!ASK_IS_OPEN && <span className="ask-soon-badge ask-soon-badge-inline">{t("ask.soon.badge")}</span>}
        </span>
      </button>

      <dialog
        ref={dialog}
        className="ask-drawer"
        aria-labelledby="ask-drawer-title"
        onClick={closeOnBackdrop}
      >
        <div className="ask-drawer-head">
          <h2 id="ask-drawer-title">{t("ask.title")}</h2>
          <button
            type="button"
            className="ask-drawer-close"
            aria-label={t("ask.close")}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="ask-drawer-body">
          {everOpened &&
            (ASK_IS_OPEN ? (
              <Suspense fallback={null}>
                <AskChat suggestions={suggestionsFor(pathname)} readQuestionFromUrl={false} />
              </Suspense>
            ) : (
              <AskSoon />
            ))}
        </div>
      </dialog>
    </>
  );
}

/** Ask Blaugrana on every page: a button at the corner that slides a chat in from the side. */
export function AskDrawer() {
  return (
    <Suspense fallback={null}>
      <Drawer />
    </Suspense>
  );
}
