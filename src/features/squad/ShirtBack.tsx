import type { Jersey } from "./jersey-data";
import "./shirt-back.css";

type ShirtBackProps = { jersey: Jersey; keeper?: boolean; className?: string };

/**
 * The back of a player's shirt: our own picture of the cloth with the name and number printed on it.
 * It fills whatever box it is given, and the print grows with the box. Decorative: the name is
 * always written next to it.
 */
export function ShirtBack({ jersey, keeper = false, className = "" }: ShirtBackProps) {
  return (
    <span aria-hidden="true" className={`sb ${className}`} data-keeper={keeper || undefined}>
      <span className="sb-name" style={{ "--letters": jersey.printed.length } as React.CSSProperties}>
        {jersey.printed}
      </span>
      {jersey.number !== null && <span className="sb-number">{jersey.number}</span>}
    </span>
  );
}
