// The team's shape with faces: each player's photo where he really plays on the ball, his passing
// links drawn underneath. Tap a face to open his player card. The pitch is drawn in SVG and the
// faces are HTML buttons laid on top, so each one is a real, focusable button.

import { Face } from "./Face";
import { playerSheetId } from "./players";
import { pitchPercent, shortNames, ShapeMap, spreadPlayers } from "./pitch";
import { SheetButton } from "./Sheet";
import type { PassLink, ShapePlayer } from "./tactics";

export function ShapeFaces({
  players,
  links,
  photos,
  side,
  hasSheet,
  labelledBy,
  tone,
}: {
  players: ShapePlayer[];
  links: PassLink[];
  photos: Map<string, string>;
  side: string;
  /** Players with a card to open (270+ minutes). The rest are shown but can't be tapped. */
  hasSheet: Set<string>;
  labelledBy: string;
  tone?: "opponent";
}) {
  const names = shortNames(players.map((player) => player.name));
  // Faces and their passing lines both use the spread-out spots, so the lines still meet the faces.
  const spread = spreadPlayers(players);
  return (
    // The pitch is a picture of real left and right: it never flips for Hebrew.
    <div className="ins-shape-faces" dir="ltr">
      <ShapeMap players={spread} links={links} labelledBy={labelledBy} bare />
      {spread.map((player) => {
        const { left, top } = pitchPercent(player.average);
        const face = (
          <>
            <Face name={player.name} photo={photos.get(player.name) ?? null} size={40} tone={tone} />
            <span className="ins-pitch-face-name">{names.get(player.name)}</span>
          </>
        );
        return (
          <div key={player.name} className="ins-pitch-face" style={{ left: `${left}%`, top: `${top}%` }}>
            {hasSheet.has(player.name) ? (
              <SheetButton target={playerSheetId(side, player.name)} className="ins-pitch-face-button" label={player.name}>
                {face}
              </SheetButton>
            ) : (
              <span className="ins-pitch-face-button" aria-hidden="true">
                {face}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
