import {
  CARD_COLOURS,
  CardFrame,
  STORY_SIZE,
  renderCard,
  wantsDownload,
} from "@/features/share/card-kit";
import { CardText, fitSize, hasHebrew } from "@/features/share/card-text";
import { ShirtCardArt } from "@/features/share/ShirtCardArt";
import { cleanShirtInput } from "@/features/share/shirt-input";
import { translate } from "@/i18n/dictionary";

/**
 * A shirt with any name and number on the back, as a picture to share. A Hebrew name gets a Hebrew
 * picture. Wide for link previews; ?shape=story makes it tall, for Stories and saving to a phone.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const { name, number } = cleanShirtInput(params.get("name"), params.get("number"));
  const jersey = { printed: name, number };
  const hebrew = hasHebrew(name);
  const tall = params.get("shape") === "story";
  const download = wantsDownload(request.url) ? "my-barca-shirt" : undefined;

  const title = hebrew ? translate("he", "shirt.shareTitle") : "MY BARÇA SHIRT";
  const numberLine =
    number === null
      ? ""
      : hebrew
        ? translate("he", "shirt.withNumber", { n: number }).replace(/\.$/, "")
        : `No. ${number}`;

  if (tall) {
    return renderCard(
      <CardFrame>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 36,
            width: "100%",
          }}
        >
          <CardText text={title} size={72} color={CARD_COLOURS.gold} />
          <ShirtCardArt jersey={jersey} width={880} />
          <CardText text={name} size={fitSize(name, 230, 940)} color="#ffffff" />
        </div>
      </CardFrame>,
      { download, size: STORY_SIZE },
    );
  }

  return renderCard(
    <CardFrame>
      <div
        style={{
          display: "flex",
          flexDirection: hebrew ? "row-reverse" : "row",
          alignItems: "center",
          gap: 64,
          width: "100%",
        }}
      >
        <ShirtCardArt jersey={jersey} />
        {hebrew ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flex: 1 }}>
            <CardText text={title} size={46} color={CARD_COLOURS.gold} />
            <CardText text={name} size={fitSize(name, 190, 620)} color="#ffffff" />
            <CardText text={numberLine} size={92} color={CARD_COLOURS.gold} />
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 36, letterSpacing: 6, color: CARD_COLOURS.gold }}>{title}</span>
            <span style={{ fontSize: name.length > 9 ? 120 : 170, lineHeight: 1 }}>{name}</span>
            <span style={{ fontSize: 120, lineHeight: 1, color: CARD_COLOURS.gold }}>
              {numberLine}
            </span>
          </div>
        )}
      </div>
    </CardFrame>,
    { download },
  );
}
