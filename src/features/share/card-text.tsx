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

/** Punctuation sits right against the word before it, with no space, as in "סיטי;". */
const isPunctuation = (text: string) => /^[,;:!?…]+$/.test(text);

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

/** How wide one line of text is drawn, in ems: multiply by the font size for pixels. */
export function measureEms(text: string): number {
  return splitRuns(text).reduce(
    (sum, run, index) =>
      sum +
      (index > 0 && !isPunctuation(run.text) ? WORD_SPACE / EM : 0) +
      (run.hebrew ? (layOutHebrew(run.text).width / EM) * EVEN : run.text.length * LATIN_WIDTH),
    0,
  );
}

/** The biggest size, up to `max`, at which the text fits on one line of `width` pixels. */
export function fitSize(text: string, max: number, width: number): number {
  const ems = measureEms(text);
  return ems === 0 ? max : Math.min(max, Math.floor(width / ems));
}

/** Breaks text into lines, word by word, each no wider than `width` pixels at `size`. */
export function wrapLines(text: string, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measureEms(longer) * size > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line) lines.push(line);
  return lines;
}

type CardTextProps = { text: string; size: number; color: string };

/** One line of text for a share picture, in Hebrew, Latin or both. */
export function CardText({ text, size, color }: CardTextProps) {
  const scale = (size * EVEN) / EM;
  const height = Math.round((ASCENT + DESCENT) * scale);
  const rtl = hasHebrew(text);
  const space = Math.round((size * WORD_SPACE) / EM);
  return (
    <div style={{ display: "flex", flexDirection: rtl ? "row-reverse" : "row", alignItems: "center" }}>
      {splitRuns(text).map((run, index) => {
        // The space goes before each part in reading order: on its right in Hebrew.
        const before = index > 0 && !isPunctuation(run.text) ? space : 0;
        const spacing = rtl ? { marginRight: before } : { marginLeft: before };
        if (!run.hebrew) {
          return (
            <span
              key={index}
              style={{ fontSize: size, lineHeight: 1, color, whiteSpace: "nowrap", ...spacing }}
            >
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
            style={spacing}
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
