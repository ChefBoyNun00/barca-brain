import Link from "next/link";
import type { ReactNode } from "react";
import type { TextKey } from "@/i18n/dictionary";
import { Icon } from "@/components/Icon";
import { T } from "@/i18n/language";

type HomeCardProps = {
  id: string;
  title: ReactNode;
  /** Small text on the other side of the title row, such as the competition. */
  aside?: ReactNode;
  /** Where "see all" goes, and what it says. */
  more?: { href: string; label: TextKey };
  className?: string;
  children: ReactNode;
};

/**
 * One card on the home page. Every block on home uses this, so they share one surface,
 * one title row and one link style, the way FotMob and Apple Sports cards do.
 */
export function HomeCard({ id, title, aside, more, className, children }: HomeCardProps) {
  return (
    <section aria-labelledby={id} className={`ov-card ${className ?? ""}`}>
      <div className="ov-head">
        <h2 id={id} className="ov-title">
          {title}
        </h2>
        {aside && <span className="ov-aside">{aside}</span>}
        {more && (
          <Link href={more.href} className="ov-more">
            <T k={more.label} />
            <Icon name="arrow" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
