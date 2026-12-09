// People as the Israeli sports press writes them, keyed by the name FotMob sends. Used on the
// Insights page. `short` is the name on a pitch or a tight label; left out, it is the last word.
// A name not listed shows in Latin letters. Add the next opponent's regulars here.

/**
 * Names our own Hebrew news has spelled more than one way, and the one spelling the app uses.
 * Applied when the news is read, so stories already stored are put right too.
 */
export const HEBREW_SPELLINGS: { match: RegExp; write: string }[] = [
  { match: /רא?פיניי?ה/g, write: "ראפיניה" },
  { match: /(?:האנסי|הנסי|האנזי) פליק/g, write: "הנזי פליק" },
  { match: /אוריאן גורן/g, write: "אוריין גורן" },
  { match: /גוורדיול|גבארדיול/g, write: "גווארדיול" },
  { match: /האולנד|האלאנד/g, write: "הולאנד" },
  { match: /בארסה אטלטיק(?![א-ת])/g, write: "בארסה אתלטיק" },
];

export const oneSpelling = (text: string): string =>
  HEBREW_SPELLINGS.reduce((out, name) => out.replace(name.match, name.write), text);

export type HebrewName = { full: string; short?: string };

export const PERSON_NAMES_HE: Record<string, HebrewName> = {
  // Barça
  "Joan García": { full: "ז׳ואן גארסיה", short: "ז׳ גארסיה" },
  "Lamine Yamal": { full: "לאמין ימאל" },
  Pedri: { full: "פדרי" },
  "Gerard Martín": { full: "ג׳רארד מרטין" },
  "Pau Cubarsí": { full: "פאו קובארסי" },
  Raphinha: { full: "ראפיניה" },
  "Fermín López": { full: "פרמין לופס" },
  "Anthony Gordon": { full: "אנתוני גורדון" },
  Rodri: { full: "רודרי" },
  "João Cancelo": { full: "ז׳ואאו קנסלו" },
  "Eric García": { full: "אריק גארסיה", short: "א׳ גארסיה" },
  "Xavi Espart": { full: "צ׳אבי אספרט" },
  "Karim Adeyemi": { full: "קארים אדיימי" },
  "Marc Bernal": { full: "מארק ברנאל" },
  "Dani Olmo": { full: "דני אולמו" },
  "Jules Koundé": { full: "ז׳ול קונדה" },
  "Andreas Christensen": { full: "אנדראס כריסטנסן" },
  "Frenkie de Jong": { full: "פרנקי דה יונג", short: "דה יונג" },
  "Gabriel Jesus": { full: "גבריאל ז׳סוס" },
  Gavi: { full: "גאבי" },
  "Brian Fariñas": { full: "בריאן פארינייאס" },
  "Alejandro Balde": { full: "אלחנדרו באלדה" },
  "Álex Balde": { full: "אלחנדרו באלדה" },
  "Dominik Livaković": { full: "דומיניק ליבאקוביץ׳" },
  "Wojciech Szczęsny": { full: "וויצ׳ך שצ׳סני" },
  "Álex Campos": { full: "אלכס קמפוס" },
  "Hamza Abdelkarim": { full: "חמזה עבדלכרים" },
  "Hans-Dieter Flick": { full: "הנזי פליק" },

  // Atlético Madrid
  "Diego Simeone": { full: "דייגו סימאונה" },
  "Jan Oblak": { full: "יאן אובלאק" },
  "Alejandro Grimaldo": { full: "אלחנדרו גרימאלדו" },
  "Marcos Llorente": { full: "מרקוס יורנטה" },
  "Dávid Hancko": { full: "דאוויד האנצ׳קו" },
  "Giuliano Simeone": { full: "ג׳וליאנו סימאונה" },
  "Julián Álvarez": { full: "חוליאן אלברס" },
  "Pablo Barrios": { full: "פבלו באריוס" },
  "Álex Baena": { full: "אלכס באאנה" },
  Koke: { full: "קוקה" },
  "Marc Pubill": { full: "מארק פוביל" },
  "Kang-In Lee": { full: "קאנג-אין לי" },
  "Robin Le Normand": { full: "רובן לה נורמן", short: "לה נורמן" },
  "Alexander Sørloth": { full: "אלכסנדר סורלות" },
  "Johnny Cardoso": { full: "ג׳וני קרדוסו" },
  "Morten Hjulmand": { full: "מורטן יולמנד" },
  "Jonathan David": { full: "ג׳ונתן דייוויד" },
  "Rodrigo Mendoza": { full: "רודריגו מנדוסה" },
  "Ademola Lookman": { full: "אדמולה לוקמן" },

  // Deportivo La Coruña (a scorer in the last match's goal list)
  "Pierre-Emerick Aubameyang": { full: "פייר-אמריק אובמיאנג", short: "אובמיאנג" },
};
