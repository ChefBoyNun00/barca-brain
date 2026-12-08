// Draws public/trencadis-ribbon.svg: the slim strip of broken tiles above the footer, in the same
// colours as public/trencadis.svg. Its right edge continues into its left one, so it repeats across
// any screen without a seam. Run `node scripts/make-trencadis-ribbon.mjs` to redraw it. It is
// seeded, so the drawing only changes when this file does.
import { writeFileSync } from "node:fs";

const HEIGHT = 28;
const STEP = 32;
const COLUMNS = 30;
const WIDTH = STEP * COLUMNS;
const GROUT = "#0b0a16";
// Mostly blue and garnet, like the shirt; gold and cream are the rare glint.
const SHIRT = ["#004d98", "#a50044", "#1767b8", "#8c0f35", "#0b2a6b", "#c2124d"];
const COLOURS = [...SHIRT, ...SHIRT, ...SHIRT, "#edbb00", "#edbb00", "#f4ecd6"];

let seed = 1899;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const jitter = (size) => (random() - 0.5) * size;

// Three rows of corners: just above the strip, through its middle, and just below it.
const rows = [-4, HEIGHT / 2, HEIGHT + 4].map((y, row) =>
  Array.from({ length: COLUMNS }, (_, column) => ({
    x: column * STEP + (row === 1 ? STEP / 2 : 0) + jitter(STEP * 0.5),
    y: y + (row === 1 ? jitter(HEIGHT * 0.4) : 0),
  })),
);
/** A corner past the right edge is the one at the left, one strip further on. */
const corner = (row, column) => {
  const { x, y } = rows[row][column % COLUMNS];
  return { x: x + (column >= COLUMNS ? WIDTH : 0), y };
};

let last = [];
const colour = () => {
  let pick;
  do pick = COLOURS[Math.floor(random() * COLOURS.length)];
  while (last.includes(pick));
  last = [...last.slice(-3), pick];
  return pick;
};

const tiles = [];
for (let column = 0; column < COLUMNS; column++) {
  for (const outer of [0, 2]) {
    tiles.push([corner(outer, column), corner(outer, column + 1), corner(1, column)]);
    tiles.push([corner(1, column), corner(1, column + 1), corner(outer, column + 1)]);
  }
}

const shapes = tiles.flatMap((points) => {
  const fill = colour();
  // Drawn a strip to either side too, so a tile cut by one edge carries on at the other.
  return [-WIDTH, 0, WIDTH]
    .map((shift) => points.map(({ x, y }) => ({ x: x + shift, y })))
    .filter((moved) => moved.some(({ x }) => x > -2) && moved.some(({ x }) => x < WIDTH + 2))
    .map((moved) => `<polygon points="${moved.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}" fill="${fill}"/>`);
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${GROUT}"/>
<g stroke="${GROUT}" stroke-width="1.6" stroke-linejoin="round">
${shapes.join("\n")}
</g>
</svg>
`;
writeFileSync(new URL("../public/trencadis-ribbon.svg", import.meta.url), svg);
