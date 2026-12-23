import type { StaticImageData } from "next/image";
import linesEdge from "./lines-edge.webp";
import lines from "./lines.webp";
import roofEdge from "./roof-edge.webp";
import roof from "./roof.webp";
import shieldEdge from "./shield-edge.webp";
import shield from "./shield.webp";
import sunEdge from "./sun-edge.webp";
import sun from "./sun.webp";

type CrestPart = {
  name: "shield" | "sun" | "roof" | "lines";
  face: StaticImageData;
  edge: StaticImageData;
  /** Copies of the edge stacked behind the face: they give the part its thickness. */
  layers: number;
};

/** The four parts of the 3D crest, back to front. Where each sits and starts is in premium.css. */
export const CREST_PARTS: CrestPart[] = [
  { name: "shield", face: shield, edge: shieldEdge, layers: 5 },
  { name: "sun", face: sun, edge: sunEdge, layers: 2 },
  { name: "roof", face: roof, edge: roofEdge, layers: 5 },
  { name: "lines", face: lines, edge: linesEdge, layers: 2 },
];
