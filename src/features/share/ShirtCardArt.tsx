import { ShirtArt } from "../squad/ShirtArt";
import type { Jersey } from "../squad/jersey-data";
import { CardText, fitSize, hasHebrew } from "./card-text";

const BASE_WIDTH = 380;

/** The back of a shirt for a share card. The name and number are real text laid on top. */
export function ShirtCardArt({
  jersey,
  keeper = false,
  width = BASE_WIDTH,
}: {
  jersey: Jersey;
  keeper?: boolean;
  width?: number;
}) {
  const ink = keeper ? "#0a1230" : "#f5c518";
  const height = Math.round((width * 224) / 200);
  const px = (size: number) => Math.round((size * width) / BASE_WIDTH);
  return (
    <div style={{ display: "flex", position: "relative", width, height }}>
      <ShirtArt
        side="back"
        jersey={jersey}
        keeper={keeper}
        idPrefix="card"
        withText={false}
        size={{ width, height }}
      />
      <div
        style={{
          position: "absolute",
          top: px(108),
          left: 0,
          width,
          display: "flex",
          justifyContent: "center",
          fontSize: px(34),
          letterSpacing: px(4),
          color: ink,
        }}
      >
        {hasHebrew(jersey.printed) ? (
          <CardText
            text={jersey.printed}
            size={fitSize(jersey.printed, px(42), px(170))}
            color={ink}
          />
        ) : (
          jersey.printed
        )}
      </div>
      <div
        style={{
          position: "absolute",
          top: px(148),
          left: 0,
          width,
          display: "flex",
          justifyContent: "center",
          fontSize: px(230),
          lineHeight: 1,
          color: ink,
        }}
      >
        {jersey.number ?? "–"}
      </div>
    </div>
  );
}
