import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Sheet } from "./Sheet";

/** A scene's title, one line on what it shows, and behind the small "i" how its numbers are made. */
export function SceneHead({ id, title, note, info }: { id: string; title: ReactNode; note?: ReactNode; info?: ReactNode }) {
  return (
    <header className="iv-head">
      <h2 id={`${id}-title`} className="iv-title">
        {title}
      </h2>
      {info && (
        <Sheet label="mc.glossary" triggerClass="iv-info" trigger={<Icon name="info" />}>
          <div className="iv-info-text">{info}</div>
        </Sheet>
      )}
      {note && <p className="iv-note">{note}</p>}
    </header>
  );
}
