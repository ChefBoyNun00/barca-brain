// People as the Israeli sports press writes them, keyed by the name FotMob sends. Used on the
// Insights page. `short` is the name on a pitch or a tight label; left out, it is the last word.
// A name not listed shows in Latin letters. Add the next opponent's regulars here.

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
};
