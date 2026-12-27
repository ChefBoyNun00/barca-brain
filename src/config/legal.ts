// The words of the three small-print pages: /privacy, /terms and /accessibility.
// Written by hand, in English and Hebrew side by side. The Hebrew was written by Claude, not a
// native speaker: Daniel, please read it before launch.
// Every claim here was checked against the code on the day in LEGAL_UPDATED. If the app starts
// collecting something new (an account, a form, a new outside service), update these pages in
// the same change, and the date. This is not legal advice: have a lawyer read them before the
// site earns money.

import type { Language } from "@/i18n/dictionary";
import { OUTLET_PHOTOS_SHOWN } from "./news";

/** One piece of text in every language the app speaks. */
export type Words = Record<Language, string>;

export type LegalSection = {
  heading: Words;
  paragraphs: readonly Words[];
  /** Shown as a bulleted list under the paragraphs. */
  items?: readonly Words[];
};

export type LegalPageText = {
  title: Words;
  intro: Words;
  sections: readonly LegalSection[];
  /** The sentence before the contact email. The line is hidden while CONTACT_EMAIL is empty. */
  contact: Words;
};

/** When these pages were last checked against the app. Change it whenever a page changes. */
export const LEGAL_UPDATED: Words = { en: "27 December 2026", he: "27 בדצמבר 2026" };

export const PRIVACY: LegalPageText = {
  title: { en: "Privacy", he: "פרטיות" },
  intro: {
    en: "Casa Barça is a free fan site with no accounts. It was built to know as little about you as possible. This page says what that little is.",
    he: "Casa Barça הוא אתר אוהדים חינמי, בלי הרשמה ובלי חשבונות. הוא נבנה כך שידע עליכם כמה שפחות. כאן מוסבר מה בדיוק.",
  },
  sections: [
    {
      heading: { en: "What we don't collect", he: "מה אנחנו לא אוספים" },
      paragraphs: [
        {
          en: "We never ask for your name, email or phone number. There are no accounts, no advertising and no cookies, and we never sell anything about you. You don't have to give us anything to use the site.",
          he: "אנחנו לא מבקשים שם, מייל או מספר טלפון. אין חשבונות, אין פרסומות ואין עוגיות, ואנחנו אף פעם לא מוכרים מידע עליכם. אתם לא חייבים למסור לנו שום דבר כדי להשתמש באתר.",
        },
      ],
    },
    {
      heading: { en: "What your own browser keeps", he: "מה נשמר בדפדפן שלכם" },
      paragraphs: [
        {
          en: "A few of your choices are saved only in your own browser, so the site remembers them next time. They never reach our database, and clearing this site's data in your browser removes them:",
          he: "כמה מהבחירות שלכם נשמרות רק בדפדפן שלכם, כדי שהאתר יזכור אותן בביקור הבא. הן לא מגיעות למסד הנתונים שלנו, ומחיקת נתוני האתר בדפדפן מוחקת אותן:",
        },
      ],
      items: [
        { en: "the language you read the site in", he: "השפה שבה אתם קוראים את האתר" },
        {
          en: "when you last opened the news, so new stories can be marked, only if you said yes",
          he: "מתי פתחתם לאחרונה את עמוד החדשות, כדי לסמן מה חדש, רק אם הסכמתם",
        },
        { en: "the end-of-season picks you made", he: "הניחושים שלכם לסוף העונה" },
        { en: "your display options, such as text size", he: "אפשרויות התצוגה שבחרתם, כמו גודל הטקסט" },
        {
          en: "your privacy choices and when you made them; after six months we ask again",
          he: "בחירות הפרטיות שלכם ומתי בחרתם; אחרי חצי שנה נשאל שוב",
        },
        {
          en: "whether you've seen the opening animation, until you close the tab",
          he: "אם כבר ראיתם את אנימציית הפתיחה, עד שתסגרו את הלשונית",
        },
      ],
    },
    {
      heading: { en: "Match alerts, if you turn them on", he: "תזכורות משחקים, אם הדלקתם אותן" },
      paragraphs: [
        {
          en: "To send you a reminder we save the alert address your browser gives us, the keys that encrypt the message, your language and the date. The address points to one browser, so it counts as personal information, but it doesn't tell us who you are. We use it only for the alerts you asked for.",
          he: "כדי לשלוח לכם תזכורת אנחנו שומרים את כתובת ההתראות שהדפדפן נותן לנו, את המפתחות שמצפינים את ההודעה, את השפה שלכם ואת התאריך. הכתובת מצביעה על דפדפן מסוים, ולכן היא נחשבת מידע אישי, אבל היא לא מגלה לנו מי אתם. אנחנו משתמשים בה רק לתזכורות שביקשתם.",
        },
        {
          en: "It is deleted when you turn alerts off, or when your browser's alert service tells us the address no longer works. The messages travel through that service, which belongs to your browser's maker, such as Google, Apple or Mozilla.",
          he: "היא נמחקת כשאתם מכבים את התזכורות, או כששירות ההתראות של הדפדפן מודיע לנו שהכתובת כבר לא פעילה. ההודעות עוברות דרך השירות הזה, ששייך ליצרנית הדפדפן, כמו גוגל, אפל או מוזילה.",
        },
      ],
    },
    {
      heading: { en: "Counting visits, only with your yes", he: "ספירת ביקורים, רק בהסכמתכם" },
      paragraphs: [
        {
          en: "If you allow it, we count which pages are visited with Vercel Web Analytics, so we know what to improve. It uses no cookies. It records the page, the site you came from, your country or area, and your type of device and browser. To avoid counting you twice, Vercel makes a code from your visit and discards it within a day. Anything typed into a web address is removed first. If you say no, the counting script is never loaded.",
          he: "אם תסכימו, נספור אילו דפים נקראים בעזרת Vercel Web Analytics, כדי לדעת מה לשפר. אין בזה עוגיות. נרשמים הדף, האתר שממנו הגעתם, המדינה או האזור שלכם וסוג המכשיר והדפדפן. כדי לא לספור אתכם פעמיים, Vercel יוצרת קוד מתוך הביקור ומוחקת אותו בתוך יממה. כל מה שהוקלד בכתובת הדף נמחק קודם. אם תסרבו, כלי הספירה לא נטען בכלל.",
        },
      ],
    },
    {
      heading: { en: "Who runs the site for us", he: "מי מפעיל את האתר עבורנו" },
      paragraphs: [
        {
          en: "The site is hosted by Vercel. Its football data, news and match-alert addresses are stored with Supabase. Like every web host, Vercel's servers see your internet (IP) address and keep short technical logs to run the site safely. Both companies are American and may handle this information outside Israel and the European Union.",
          he: "האתר מתארח אצל Vercel. נתוני הכדורגל, החדשות וכתובות ההתראות שמורים אצל Supabase. כמו כל שירות אחסון, השרתים של Vercel רואים את כתובת האינטרנט (IP) שלכם ושומרים יומני מערכת קצרים כדי להפעיל את האתר בבטחה. שתי החברות אמריקאיות, וייתכן שהן יטפלו במידע הזה מחוץ לישראל ולאיחוד האירופי.",
        },
      ],
    },
    {
      heading: { en: "Pictures from other sites", he: "תמונות מאתרים אחרים" },
      paragraphs: [
        {
          en: "Crests load from football-data.org, and some photos from Wikimedia. Like any site, they see your internet address when your browser loads them. Links to other sites follow those sites' own privacy rules.",
          he: "הסמלים נטענים מ־football-data.org וחלק מהתמונות מ־Wikimedia. כמו כל אתר, הם רואים את כתובת האינטרנט שלכם כשהדפדפן טוען אותם. קישורים לאתרים אחרים כפופים לכללי הפרטיות של אותם אתרים.",
        },
        ...(OUTLET_PHOTOS_SHOWN
          ? [
              {
                en: "News photos load straight from the outlet that published them, which then sees your internet address too. Your browser is told not to say which page you were on.",
                he: "תמונות החדשות נטענות ישירות מכלי התקשורת שפרסם אותן, וגם הוא רואה אז את כתובת האינטרנט שלכם. הדפדפן מקבל הוראה לא לציין מאיזה דף הגעתם.",
              },
            ]
          : []),
      ],
    },
    {
      heading: { en: "Your rights", he: "הזכויות שלכם" },
      paragraphs: [
        {
          en: "Under Israel's Privacy Protection Law, and the GDPR for visitors in the European Union, you can ask what we hold about you, and ask us to correct or delete it. You can also take back a yes at any time. The switches and the delete button at the foot of this page do both the deleting and the taking back, without asking anyone.",
          he: "לפי חוק הגנת הפרטיות בישראל, ולפי ה־GDPR למבקרים מהאיחוד האירופי, אתם יכולים לשאול איזה מידע יש לנו עליכם, ולבקש לתקן או למחוק אותו. אתם גם יכולים לחזור בכם מהסכמה בכל רגע. את המחיקה ואת ביטול ההסכמה אפשר לעשות לבד, בכפתור ובמתגים שבתחתית הדף הזה.",
        },
        {
          en: "If you think we handled your information wrongly, you can complain to the Privacy Protection Authority in Israel, or to the data protection authority of your country in the European Union.",
          he: "אם לדעתכם טיפלנו במידע שלכם שלא כדין, אתם יכולים להתלונן ברשות להגנת הפרטיות בישראל, או ברשות להגנת מידע במדינה שלכם באיחוד האירופי.",
        },
      ],
    },
    {
      heading: { en: "Changes", he: "שינויים" },
      paragraphs: [
        {
          en: "If any of this changes, we'll update this page and the date at the top.",
          he: "אם משהו מזה ישתנה, נעדכן את הדף הזה ואת התאריך שבראשו.",
        },
      ],
    },
  ],
  contact: { en: "Questions about privacy? Email", he: "שאלות על פרטיות? כתבו לנו:" },
};

export const TERMS: LegalPageText = {
  title: { en: "Terms of use", he: "תנאי שימוש" },
  intro: {
    en: "By using Casa Barça you agree to these terms. They're short and in plain words on purpose.",
    he: "השימוש ב־Casa Barça מהווה הסכמה לתנאים האלה. הם קצרים וכתובים בפשטות בכוונה.",
  },
  sections: [
    {
      heading: { en: "An unofficial fan project", he: "פרויקט אוהדים לא רשמי" },
      paragraphs: [
        {
          en: "Casa Barça is made by a fan. It is not affiliated with, or endorsed by, FC Barcelona, La Liga, UEFA or any other club or league. Club names, crests and trademarks belong to their owners and appear only to show which team is which.",
          he: "Casa Barça נבנה בידי אוהד. הוא אינו קשור ל־FC ברצלונה, ללה ליגה, לאופ״א או לשום מועדון או ליגה אחרים, ואינו מטעמם. שמות המועדונים, הסמלים והסימנים המסחריים שייכים לבעליהם, ומופיעים רק כדי לזהות את הקבוצות.",
        },
      ],
    },
    {
      heading: { en: "Information as it is", he: "המידע כמו שהוא" },
      paragraphs: [
        {
          en: "Scores, tables and news come from outside sources, and can be late, incomplete or wrong. The site is free and offered as it is, with no promise that it is accurate, complete or always available. Don't rely on it for decisions that matter, including betting.",
          he: "התוצאות, הטבלאות והחדשות מגיעות ממקורות חיצוניים, והן עלולות להתעדכן באיחור, להיות חלקיות או שגויות. האתר חינמי ומוצע כמו שהוא, בלי התחייבות שהמידע מדויק, מלא או זמין תמיד. אל תסתמכו עליו בהחלטות חשובות, כולל הימורים.",
        },
      ],
    },
    {
      heading: { en: "Written by AI", he: "נכתב בידי בינה מלאכותית" },
      paragraphs: [
        {
          en: "News summaries, translations and briefings are written by AI. They are based on real reports and data, but AI still makes mistakes. Check the linked sources before relying on anything.",
          he: "סיכומי החדשות, התרגומים והתקצירים נכתבים בידי בינה מלאכותית. הם מבוססים על דיווחים ונתונים אמיתיים, אבל בינה מלאכותית עדיין טועה. בדקו את המקורות המקושרים לפני שאתם סומכים על משהו.",
        },
      ],
    },
    {
      heading: { en: "Other people's work", he: "יצירות של אחרים" },
      paragraphs: [
        {
          en: `${OUTLET_PHOTOS_SHOWN ? "Headlines and news photos" : "The original reports and their headlines"} belong to the outlets that published them, and every story links to its sources. Photos from Wikimedia keep their own licences, listed on the Credits page.`,
          he: `${OUTLET_PHOTOS_SHOWN ? "הכותרות ותמונות החדשות שייכות לכלי התקשורת שפרסמו אותן" : "הדיווחים המקוריים והכותרות שלהם שייכים לכלי התקשורת שפרסמו אותם"}, וכל ידיעה מקשרת למקורות שלה. תמונות מ־Wikimedia נשארות תחת הרישיונות שלהן, שמפורטים בדף הקרדיטים.`,
        },
      ],
    },
    {
      heading: { en: "Taking something down", he: "הסרת תוכן" },
      paragraphs: [
        {
          en: "If something here belongs to you, or says something wrong or hurtful about you, write to us. We check every request, and take the item down while we check when the claim looks serious. Please include:",
          he: "אם משהו כאן שייך לכם, או אומר עליכם דבר שגוי או פוגע, כתבו לנו. אנחנו בודקים כל פנייה, וכשהטענה נראית רצינית נסיר את התוכן כבר בזמן הבדיקה. צרפו בבקשה:",
        },
      ],
      items: [
        { en: "the address of the page and what on it is the problem", he: "את כתובת הדף ומה בו הבעיה" },
        {
          en: "why it is yours, or what is wrong in it",
          he: "למה התוכן שייך לכם, או מה לא נכון בו",
        },
        { en: "how to reach you with an answer", he: "איך להחזיר לכם תשובה" },
      ],
    },
    {
      heading: { en: "Fair use", he: "שימוש הוגן" },
      paragraphs: [
        {
          en: "Please don't try to break or overload the site, or copy it in bulk. We may block access that does.",
          he: "בבקשה אל תנסו לפרוץ לאתר, להעמיס עליו או להעתיק אותו בכמויות. אנחנו עשויים לחסום גישה כזו.",
        },
      ],
    },
    {
      heading: { en: "Responsibility", he: "אחריות" },
      paragraphs: [
        {
          en: "As far as the law allows, we are not responsible for any loss caused by using the site or relying on it. Nothing here takes away rights the law gives you and that cannot be waived.",
          he: "ככל שהחוק מתיר, איננו אחראים לשום נזק שנגרם משימוש באתר או מהסתמכות עליו. שום דבר כאן לא גורע מזכויות שהחוק נותן לכם ושאי אפשר לוותר עליהן.",
        },
      ],
    },
    {
      heading: { en: "Changes", he: "שינויים" },
      paragraphs: [
        {
          en: "We may change the site or these terms at any time. The date at the top shows the latest version.",
          he: "אנחנו רשאים לשנות את האתר או את התנאים האלה בכל עת. התאריך שבראש הדף מציין את הגרסה העדכנית.",
        },
      ],
    },
  ],
  contact: {
    en: "Questions, corrections or takedown requests? Email",
    he: "שאלות, תיקונים או בקשות הסרה? כתבו לנו:",
  },
};

export const ACCESSIBILITY: LegalPageText = {
  title: { en: "Accessibility statement", he: "הצהרת נגישות" },
  intro: {
    en: "We want every fan to be able to use Casa Barça, including people with disabilities. This statement explains what has been done, what still falls short, and how to reach us.",
    he: "אנחנו רוצים שכל אוהד ואוהדת יוכלו להשתמש ב־Casa Barça, כולל אנשים עם מוגבלות. ההצהרה הזו מסבירה מה נעשה, מה עדיין חסר ואיך לפנות אלינו.",
  },
  sections: [
    {
      heading: { en: "Our target", he: "היעד שלנו" },
      paragraphs: [
        {
          en: "We aim to meet Israeli Standard 5568, which is based on the Web Content Accessibility Guidelines (WCAG) 2.0 at level AA. The site was built with these rules in mind, and an automated check runs clean on its main pages, but it has not had a formal accessibility audit yet, so some parts may fall short.",
          he: "אנחנו שואפים לעמוד בתקן הישראלי 5568, המבוסס על הנחיות הנגישות לתוכן באינטרנט (WCAG) 2.0 ברמה AA. האתר נבנה לפי הכללים האלה, ובדיקה אוטומטית של הדפים הראשיים לא מצאה בהם הפרות של התקן, אבל האתר עדיין לא עבר בדיקת נגישות רשמית, ולכן ייתכן שחלקים ממנו אינם עומדים בהם במלואם.",
        },
      ],
    },
    {
      heading: { en: "What has been done", he: "מה נעשה" },
      paragraphs: [],
      items: [
        {
          en: "The whole site works in English and in Hebrew, with Hebrew laid out right to left.",
          he: "כל האתר זמין בעברית ובאנגלית, והעברית מוצגת מימין לשמאל.",
        },
        {
          en: "Every page has a \"Skip to content\" link, and can be used with a keyboard alone, with a visible focus outline.",
          he: "בכל דף יש קישור \"דלגו לתוכן\", ואפשר להשתמש בו במקלדת בלבד, עם סימון ברור של הפריט הנבחר.",
        },
        {
          en: "Buttons and links are large enough to tap on a phone.",
          he: "הכפתורים והקישורים גדולים מספיק ללחיצה בטלפון.",
        },
        {
          en: "Display options at the top of this page make the text larger, the contrast stronger and the spacing wider, underline links and stop motion. A link to them is at the foot of every page.",
          he: "אפשרויות התצוגה שבראש הדף הזה מגדילות את הטקסט, מחזקות את הניגודיות, מרחיבות את הרווחים, מוסיפות קו תחתון לקישורים ועוצרות תנועה. קישור אליהן נמצא בתחתית כל דף.",
        },
        {
          en: "Animation is also switched off when your device asks for reduced motion.",
          he: "האנימציות כבויות גם כשהמכשיר שלכם מוגדר להפחתת תנועה.",
        },
        {
          en: "Headings, labels and descriptions are written for screen readers, and purely decorative pictures are hidden from them.",
          he: "הכותרות, התוויות והתיאורים כתובים כך שקוראי מסך יוכלו להקריא אותם, ותמונות שהן קישוט בלבד מוסתרות מהם.",
        },
        {
          en: "You can zoom the page in your browser without losing content.",
          he: "אפשר להגדיל את הדף בדפדפן בלי לאבד תוכן.",
        },
      ],
    },
    {
      heading: { en: "Known limitations", he: "מגבלות ידועות" },
      paragraphs: [],
      items: [
        {
          en: "At the largest text size, a few short labels, such as team names on the Insights page, are cut off on a phone.",
          he: "בגודל הטקסט הגדול ביותר, כמה תוויות קצרות, כמו שמות קבוצות בדף התובנות, נחתכות בטלפון.",
        },
        {
          en: "Some charts and animated graphics may be hard to follow with a screen reader.",
          he: "ייתכן שחלק מהתרשימים והגרפיקה המונפשת יהיו קשים להבנה עם קורא מסך.",
        },
        {
          en: "Pages on other sites that we link to, such as the club's site, YouTube and news outlets, are outside our control.",
          he: "דפים באתרים אחרים שאנחנו מקשרים אליהם, כמו אתר המועדון, יוטיוב וכלי התקשורת, אינם בשליטתנו.",
        },
      ],
    },
    {
      heading: { en: "Tell us", he: "ספרו לנו" },
      paragraphs: [
        {
          en: "If something is hard to use, tell us what it was and on which page, and we'll fix it as soon as we can. Our accessibility contact is the Casa Barça team.",
          he: "אם משהו קשה לשימוש, ספרו לנו מה ובאיזה דף, ונתקן בהקדם האפשרי. רכז הנגישות שלנו הוא צוות Casa Barça.",
        },
      ],
    },
  ],
  contact: { en: "Accessibility contact, the Casa Barça team:", he: "פנייה לרכז הנגישות, צוות Casa Barça:" },
};
