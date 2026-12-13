/**
 * The arcs that run round the crest while something loads: one garnet, one blue the other way.
 * Adapted from "ring-resize" in svg-spinners by Utkarsh Verma (MIT licence),
 * https://github.com/n3r4zzurr0/svg-spinners. Copyright (c) Utkarsh Verma. The full licence
 * text is in that repository. The look is in premium.css (.crest-ring).
 */
export function CrestRing() {
  return (
    <svg className="crest-ring" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {/* A whole gold circle that draws itself once; only the intro shows it. */}
      <circle className="crest-ring-gold" cx="12" cy="12" r="11.3" pathLength="100" />
      <g className="crest-ring-turn" data-arc="garnet">
        <circle cx="12" cy="12" r="10.4" pathLength="100" />
      </g>
      <g className="crest-ring-turn" data-arc="blue">
        <circle cx="12" cy="12" r="8.8" pathLength="100" />
      </g>
    </svg>
  );
}
