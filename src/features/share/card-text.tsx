import letters from "./hebrew-letters.json";

// The picture maker writes every line left to right, so Hebrew came out backwards (נועה as העונ).
// Here Hebrew is drawn letter by letter from the right, with the shapes of the site's own headline
// font. Other letters stay normal text in the card's font.

type Letter = { width: number; path: string };
const LETTERS: Record<string, Letter> = {
  ...letters,
  ".": { width: 240, path: "M50 0L190 0L190 -140L50 -140Z" },
};
// A typed apostrophe or hyphen becomes the Hebrew mark.
const AS_HEBREW: Record<string, string> = { "'": "׳", "-": "־" };
const EM = 1000;
const DESCENT = 220; // room under the line for ן ך ף ץ ק
const ASCENT = 780; // and above it for ל
const WORD_SPACE = 240;
/** Hebrew letters are shorter than Bebas capitals; this makes them look the same height. */
const EVEN = 1.15;
/** A generous average for a Bebas capital, in ems. */
const LATIN_WIDTH = 0.46;

export const hasHebrew = (text: string) => /[א-ת]/.test(text);

export type Run = { hebrew: boolean; text: string };

/** "דני LEO" becomes a Hebrew run and a Latin run, in reading order. Vowel points are left out. */
export function splitRuns(text: string): Run[] {
  const plain = text.normalize("NFD").replace(/[֑-ֽֿ-ׇ]/g, "").normalize("NFC");
  const parts = plain.match(/[א-ת][־א-ת׳״'.\- ]*|[^א-ת]+/g) ?? [];
  return parts
    .map((part) => ({ hebrew: hasHebrew(part), text: part.trim() }))
    .filter((run) => run.text !== "");
}

/** Places each Hebrew letter, the first one furthest right. Units are thousandths of an em. */
export function layOutHebrew(text: string): { width: number; glyphs: { x: number; path: string }[] } {
  const shapes = [...text].map(
    (char): Letter => LETTERS[AS_HEBREW[char] ?? char] ?? { width: WORD_SPACE, path: "" },
  );
  const width = shapes.reduce((sum, shape) => sum + shape.width, 0);
  let x = width;
  const glyphs = shapes.map((shape) => {
    x -= shape.width;
    return { x, path: shape.path };
  });
  return { width, glyphs };
}

/** The biggest size, up to `max`, at which the text fits on one line of `width` pixels. */
export function fitSize(text: string, max: number, width: number): number {
  const ems = splitRuns(text).reduce(
    (sum, run, index) =>
      sum +
      (index > 0 ? WORD_SPACE / EM : 0) +
      (run.hebrew ? (layOutHebrew(run.text).width / EM) * EVEN : run.text.length * LATIN_WIDTH),
    0,
  );
  return ems === 0 ? max : Math.min(max, Math.floor(width / ems));
}

type CardTextProps = { text: string; size: number; color: string };

/** One line of text for a share picture, in Hebrew, Latin or both. */
export function CardText({ text, size, color }: CardTextProps) {
  const scale = (size * EVEN) / EM;
  const height = Math.round((ASCENT + DESCENT) * scale);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: hasHebrew(text) ? "row-reverse" : "row",
        alignItems: "center",
        gap: Math.round((size * WORD_SPACE) / EM),
      }}
    >
      {splitRuns(text).map((run, index) => {
        if (!run.hebrew) {
          return (
            <span key={index} style={{ fontSize: size, lineHeight: 1, color, whiteSpace: "nowrap" }}>
              {run.text}
            </span>
          );
        }
        const { width, glyphs } = layOutHebrew(run.text);
        return (
          <svg
            key={index}
            width={Math.ceil(width * scale)}
            height={height}
            viewBox={`0 ${-ASCENT} ${width} ${ASCENT + DESCENT}`}
          >
            {glyphs.map((glyph, at) => (
              <path key={at} d={glyph.path} transform={`translate(${glyph.x} 0)`} fill={color} />
            ))}
          </svg>
        );
      })}
    </div>
  );
}
