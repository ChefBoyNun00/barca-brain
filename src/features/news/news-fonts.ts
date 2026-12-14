import { Source_Serif_4 } from "next/font/google";

/**
 * The news pages' reading face: a newspaper serif for English headlines and story text, as The
 * Athletic sets them. Latin only, so Hebrew never uses it: Hebrew keeps the app's own Hebrew font.
 */
export const newsSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-news-serif",
  display: "swap",
});
