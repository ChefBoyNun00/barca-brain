import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { Big_Shoulders, Inter, Noto_Sans_Hebrew } from "next/font/google";
import localFont from "next/font/local";
import { preload } from "react-dom";
import { DISPLAY_SCRIPT } from "@/features/accessibility/display";
import { SiteAnalytics } from "@/features/analytics/SiteAnalytics";
import { ConsentBanner } from "@/features/privacy/ConsentBanner";
import { CREST_PARTS } from "@/components/crest/parts";
import { IntroSplash } from "@/components/IntroSplash";
import { PointerTilt } from "@/components/motion/PointerTilt";
import { LanguageReady } from "@/components/LanguageReady";
import { LoaderWarmup } from "@/components/LoaderWarmup";
import { SiteFooter } from "@/components/SiteFooter";
import { SkipLink } from "@/components/SkipLink";
import { TabTitle } from "@/components/TabTitle";
import { TabBar } from "@/components/TabBar";
import { INTRO_STORAGE_KEY, LANGUAGE_STORAGE_KEY } from "@/config/display";
import { APP_START_MS, INTRO_PICTURES_MS } from "@/config/motion";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/config/site";
import { FIRST_VISIT_LANGUAGE } from "@/i18n/first-visit";
import { LANGUAGES, RTL_LANGUAGES } from "@/i18n/dictionary";
import "./globals.css";
// The premium layer: loaded after globals.css so its look wins. See the note at its top.
import "./premium.css";
// One card system for every page, laid out like the leading sports apps. Loaded last, so it wins.
import "@/features/home/overview.css";
// Buttons, press feedback and the phone's tab bar, the same on every page. Delete to undo the look.
import "./controls.css";
// The visitor's own display options. After everything else, so they win.
import "@/features/accessibility/accessibility.css";

// The whole app uses one pair: the display face for headlines and big numbers, and Inter for
// everything you read. Every page takes them from --font-display and --font-inter.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const display = Big_Shoulders({
  variable: "--font-display",
  subsets: ["latin"],
});

// The fonts above have no Hebrew letters. Hebrew pages keep them for Latin letters and digits, so
// names, scores and numbers look exactly as in English, and only the Hebrew letters come from
// Noto Sans Hebrew, which is built on the same proportions as Inter.
const hebrew = Noto_Sans_Hebrew({
  variable: "--font-hebrew",
  subsets: ["hebrew"],
});

// Hebrew headlines: the narrow cut of the same font, to stand next to Big Shoulders. Self-hosted
// because Google's loader only gives the normal width; the file holds Hebrew letters only.
const hebrewDisplay = localFont({
  src: [{ path: "../assets/fonts/NotoSansHebrew-Condensed.woff2", weight: "500 900", style: "normal" }],
  variable: "--font-hebrew-display",
  declarations: [
    { prop: "font-stretch", value: "62.5%" },
    { prop: "unicode-range", value: "U+0590-05FF, U+FB1D-FB4F" },
    // Its Hebrew letters are shorter than Big Shoulders' tall capitals; this evens them out.
    { prop: "size-adjust", value: "110%" },
  ],
  adjustFontFallback: false,
});

/**
 * "'Inter', 'Inter Fallback'" becomes "'Inter'": the web font alone. The fallback is a resized
 * Arial that also has Hebrew letters, so left in a Hebrew stack it would draw them before our
 * Hebrew font got a turn. Read from next/font, so the real family names are never hand-copied.
 */
function webFontOnly(font: { style: { fontFamily: string } }): string {
  return (font.style.fontFamily.split(",")[0] ?? font.style.fontFamily).trim();
}

/** The Latin faces on their own, for the Hebrew font stacks in globals.css. */
const latinFaces = {
  "--latin-body": webFontOnly(inter),
  "--latin-display": webFontOnly(display),
} as CSSProperties;

/** Every picture of the 3D crest: the opening screen needs them before anything else. */
const CREST_PICTURES = CREST_PARTS.flatMap(({ face, edge }) => [face.src, edge.src]);

/**
 * Runs before the first paint. Either the intro was seen on this visit (or is not wanted), or its
 * crest waits for its pictures and then flies: on a slow connection the parts would otherwise pop
 * in halfway. Only our own constants, nothing from a visitor goes into it.
 */
const INTRO_SCRIPT = `try{var r=document.documentElement,s=null;try{s=sessionStorage.getItem(${JSON.stringify(INTRO_STORAGE_KEY)})}catch(e){}if(s||r.hasAttribute("data-calm")||matchMedia("(prefers-reduced-motion: reduce)").matches){r.dataset.intro="seen"}else{r.dataset.intro="wait";var go=function(){r.dataset.intro="play"};setTimeout(go,${INTRO_PICTURES_MS});Promise.all(${JSON.stringify(CREST_PICTURES)}.map(function(u){var i=new Image();i.fetchPriority="high";i.src=u;return i.decode().catch(function(){})})).then(go)}}catch(e){}`;

/**
 * Puts the saved language (or, on a first visit, FIRST_VISIT_LANGUAGE) on the page before it paints, so a Hebrew reader never sees the layout
 * jump from left-to-right to right-to-left. The text itself is still English until the app
 * starts, so it also marks the page as waiting (data-lang-pending), which keeps it hidden until
 * <LanguageReady /> sees the switch. If everything has loaded and the app still has not started
 * (instrumentation-client.ts), it never will: data-app-missing then shows the English page.
 * Only our own constants go into it.
 */
const LANGUAGE_SCRIPT = `try{var d=document.documentElement,l=null;try{l=localStorage.getItem(${JSON.stringify(LANGUAGE_STORAGE_KEY)})}catch(e){}if(!(l&&${JSON.stringify(LANGUAGES)}.indexOf(l)>-1))l=${JSON.stringify(FIRST_VISIT_LANGUAGE)};d.lang=l;d.dir=${JSON.stringify(RTL_LANGUAGES)}.indexOf(l)>-1?"rtl":"ltr";if(l!=="en"){d.dataset.langPending=l;var m=function(){if(!("appAwake" in d.dataset))d.dataset.appMissing=""};setTimeout(function(){document.readyState==="complete"?m():addEventListener("load",m)},${APP_START_MS})}}catch(e){}`;

/**
 * Link previews (WhatsApp, LinkedIn, Facebook) in Hebrew, for the Israel launch. The picture is a
 * still made in the ad's style (public/og-casa.jpg; photo by Jordi Roca, CC BY-SA 2.0, on /credits).
 * The live English season card is still at /card/season for anyone who wants to share it.
 */
const SHARE_TITLE = "Casa Barça · כל החדשות של בארסה, בעברית";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SHARE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: "/og-casa.jpg", width: 1200, height: 630, alt: "Casa Barça: כל החדשות של בארסה, בעברית" }],
    siteName: SITE_NAME,
    locale: "he_IL",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: SHARE_TITLE, description: SITE_DESCRIPTION, images: ["/og-casa.jpg"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  for (const picture of CREST_PICTURES) preload(picture, { as: "image", fetchPriority: "high" });
  return (
    <html
      lang="en"
      className={`${inter.variable} ${display.variable} ${hebrew.variable} ${hebrewDisplay.variable} h-full antialiased`}
      style={latinFaces}
      suppressHydrationWarning
    >
      <head>
        {/* First: the intro below asks it whether motion is wanted. */}
        <script dangerouslySetInnerHTML={{ __html: DISPLAY_SCRIPT }} />
        {/* Marks the intro as seen before the page paints, so it never flashes on a reload. */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LANGUAGE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <SkipLink />
        <IntroSplash />
        <PointerTilt />
        <LanguageReady />
        <LoaderWarmup />
        {/* It reads the address, which only exists per request: without its own Suspense the build fails. */}
        <Suspense fallback={null}>
          <TabTitle />
        </Suspense>
        {children}
        <div aria-hidden="true" className="mosaic-band" />
        <SiteFooter />
        <TabBar />
        <ConsentBanner />
        <SiteAnalytics />
      </body>
    </html>
  );
}
