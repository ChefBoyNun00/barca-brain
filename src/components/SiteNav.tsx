"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SITE_LOGO_URL } from "@/config/display";
import { SECTIONS, type Section } from "@/config/sections";
import { useServerWords, useT } from "@/i18n/language";
import { LanguageToggle } from "./LanguageToggle";
import { SKIP_TARGET_ID } from "./SkipLink";

const MENU_ID = "site-menu";

export function isActive(pathname: string, { href, also = [] }: Section): boolean {
  if (href === "/") return pathname === "/";
  return [href, ...also].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function NavShell({ pathname }: { pathname: string }) {
  const t = useT();
  const serverWords = useServerWords();
  // The menu belongs to one page, so arriving on another page closes it by itself.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLElement>(null);

  // On a phone the links are a sideways row: bring the current page's link into view.
  // Before the page paints, or the row would be seen jumping on every page change.
  useLayoutEffect(() => {
    const row = links.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current || row.scrollWidth <= row.clientWidth) return;
    const rowBox = row.getBoundingClientRect();
    const linkBox = current.getBoundingClientRect();
    row.scrollLeft += linkBox.left + linkBox.width / 2 - (rowBox.left + rowBox.width / 2);
  }, [pathname]);

  // While the menu is open: the page behind stays still, Escape closes it, and focus moves in.
  useEffect(() => {
    if (!open) return;
    const button = toggle.current;
    document.documentElement.dataset.menuOpen = "";
    menu.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenFor(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete document.documentElement.dataset.menuOpen;
      window.removeEventListener("keydown", onKey);
      button?.focus();
    };
  }, [open]);

  return (
    <>
      <header className="hdr" data-open={open || undefined}>
        <div className="hdr-inner">
          <Link href="/" className="hdr-brand" aria-label="Casa Barça">
            <Image src={SITE_LOGO_URL} alt="" width={32} height={35} unoptimized />
            <span className="hdr-name">Casa Barça</span>
          </Link>
          <nav ref={links} aria-label={t("a11y.main")} className="hdr-links" data-server-words={serverWords}>
            <ul>
              {SECTIONS.filter((section) => section.inBar).map((section) => (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    aria-current={isActive(pathname, section) ? "page" : undefined}
                  >
                    {t(section.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hdr-lang">
            <LanguageToggle />
          </div>
          <button
            ref={toggle}
            type="button"
            className="hdr-menu"
            aria-expanded={open}
            aria-controls={MENU_ID}
            onClick={() => setOpenFor(open ? null : pathname)}
          >
            <span className="hdr-menu-word" data-server-words={serverWords}>{t(open ? "nav.close" : "nav.more")}</span>
            <span aria-hidden="true" className="hdr-menu-lines">
              <span />
              <span />
            </span>
          </button>
        </div>
      </header>

      <div
        ref={menu}
        id={MENU_ID}
        className="menu"
        data-open={open || undefined}
        role="dialog"
        aria-modal="true"
        aria-label={t("a11y.allPages")}
        // inert, not hidden: hidden would cut the closing animation off. CSS hides it after.
        inert={!open}
      >
        <nav aria-label={t("a11y.allPages")} className="menu-inner">
          <ol className="menu-links">
            {SECTIONS.map((section, index) => (
              <li key={section.href} style={{ "--i": index } as CSSProperties}>
                <Link
                  href={section.href}
                  aria-current={isActive(pathname, section) ? "page" : undefined}
                  onClick={() => setOpenFor(null)}
                >
                  <span className="menu-num">{String(index + 1).padStart(2, "0")}</span>
                  <span className="menu-word">{t(section.label)}</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="menu-foot">
            <p className="menu-motto">Més que un club</p>
            <LanguageToggle />
          </div>
        </nav>
      </div>
    </>
  );
}

/** Reads the current page, so the menu can mark where you are. */
function ActiveNav() {
  return <NavShell pathname={usePathname()} />;
}

/** The page's title and the rest of <main> come after this mark, and wait for it (globals.css). */
function PageWords() {
  return <span hidden data-server-words={useServerWords()} />;
}

/**
 * The address is only known at request time on pages like /matches/[id], so it loads inside
 * Suspense. Until it does, the header shows with nothing marked, so it is never missing.
 */
export function SiteNav() {
  return (
    <>
      <Suspense fallback={<NavShell pathname="" />}>
        <ActiveNav />
      </Suspense>
      {/* Where "Skip to content" lands: right after the header, just before the page's <main>.
          Static, so the link works before any script runs. */}
      <span id={SKIP_TARGET_ID} tabIndex={-1} />
      <PageWords />
    </>
  );
}
