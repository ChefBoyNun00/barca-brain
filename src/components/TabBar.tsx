"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SECTIONS } from "@/config/sections";
import { useServerWords, useT } from "@/i18n/language";
import { Icon } from "./Icon";
import { isActive } from "./SiteNav";

function Tabs({ pathname }: { pathname: string }) {
  const t = useT();
  const serverWords = useServerWords();
  return (
    <nav className="tabbar" aria-label={t("a11y.main")}>
      <ul>
        {SECTIONS.map(
          (section) =>
            section.tab && (
              <li key={section.href}>
                <Link
                  href={section.href}
                  aria-current={isActive(pathname, section) ? "page" : undefined}
                >
                  <span className="tabbar-icon">
                    <Icon name={section.tab} />
                  </span>
                  <span className="tabbar-label" data-server-words={serverWords}>{t(section.label)}</span>
                </Link>
              </li>
            ),
        )}
      </ul>
    </nav>
  );
}

function ActiveTabs() {
  return <Tabs pathname={usePathname()} />;
}

/**
 * The phone's main navigation, within thumb's reach. It is mounted once in the layout, outside the
 * page transition: a moving parent would drag a fixed bar along with it. Hidden on wide screens,
 * where the header has room for the links.
 */
export function TabBar() {
  return (
    <Suspense fallback={<Tabs pathname="" />}>
      <ActiveTabs />
    </Suspense>
  );
}
