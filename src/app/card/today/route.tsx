import { connection } from "next/server";
import { NEWS_BRIEFING_FRESH_HOURS } from "@/config/news";
import { CARD_COLOURS, CARD_SIZE, CardFrame, renderCard, wantsDownload } from "@/features/share/card-kit";
import { CardText, wrapLines } from "@/features/share/card-text";
import { getTodayData } from "@/features/today/get-today-data";
import { briefingInLanguage, israelShortDate } from "@/features/today/today";
import { translate, type Language } from "@/i18n/dictionary";

/** The card's padding is 56px on each side. */
const TEXT_WIDTH = CARD_SIZE.width - 2 * 56;
const MAX_LINES = 3;
const SIZES = [92, 84, 76, 68, 60, 54, 48];

/** The biggest size at which the headline takes at most three lines, cut short if even the smallest is too long. */
function layOutHeadline(headline: string, hebrew: boolean): { size: number; lines: string[] } {
  for (const size of SIZES) {
    const lines = wrapLines(headline, size, TEXT_WIDTH);
    if (lines.length <= MAX_LINES) return { size, lines };
  }
  const size = SIZES.at(-1) ?? 48;
  const lines = wrapLines(headline, size, TEXT_WIDTH).slice(0, MAX_LINES);
  // The Hebrew letters include "." but not "…".
  lines[MAX_LINES - 1] = `${lines[MAX_LINES - 1]}${hebrew ? "..." : "…"}`;
  return { size, lines };
}

/**
 * The day's briefing as a picture, for WhatsApp and link previews: Hebrew unless ?lang=en.
 * With no fresh briefing in that language it shows only the title and the date, never English
 * on a Hebrew card.
 */
export async function GET(request: Request) {
  await connection();
  const { now, briefing } = await getTodayData();
  const language: Language = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "he";
  const hebrew = language === "he";
  const text = briefingInLanguage(briefing, language, now, NEWS_BRIEFING_FRESH_HOURS);
  const title = translate(language, "today.title");
  const date = israelShortDate(now);

  const headline = text ? text.headline : title;
  const { size, lines } = layOutHeadline(hebrew ? headline : headline.toUpperCase(), hebrew);

  return renderCard(
    <CardFrame>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: hebrew ? "flex-end" : "flex-start",
          width: "100%",
          gap: 10,
        }}
      >
        {/* Title, dot and date as separate pieces, so the dot sits between them in either direction. */}
        <div style={{ display: "flex", flexDirection: hebrew ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
          {text && <CardText text={hebrew ? title : title.toUpperCase()} size={40} color={CARD_COLOURS.gold} />}
          {text && <span style={{ fontSize: 40, lineHeight: 1, color: CARD_COLOURS.gold }}>·</span>}
          <span style={{ fontSize: 40, lineHeight: 1, color: CARD_COLOURS.gold }}>{date}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: hebrew ? "flex-end" : "flex-start", gap: 6, marginTop: 8 }}>
          {lines.map((line) => (
            <CardText key={line} text={line} size={size} color="#ffffff" />
          ))}
        </div>
      </div>
    </CardFrame>,
    { download: wantsDownload(request.url) ? `barca-today-${date}` : undefined },
  );
}
