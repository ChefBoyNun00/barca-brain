// The words of the three small-print pages: /privacy, /terms and /accessibility.
// Written by hand, in English and Hebrew side by side. The Hebrew was written by Claude, not a
// native speaker: Daniel, please read it before launch.
// Every claim here was checked against the code on the day in LEGAL_UPDATED. If the app starts
// collecting something new (an account, a form, a new outside service), update these pages in
// the same change, and the date. This is not legal advice: have a lawyer read them before the
// site earns money.

import type { Language } from "@/i18n/dictionary";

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
export const LEGAL_UPDATED: Words = { en: "10 December 2026", he: "10 בדצמבר 2026" };

export const PRIVACY: LegalPageText = {
  title: { en: "Privacy", he: "פרטיות" },
  intro: {
    en: "Barça Brain is a free fan site with no accounts. It was built to know as little about you as possible. This page says what that little is.",
    he: "Barça Brain הוא אתר אוהדים חינמי, בלי הרשמה ובלי חשבונות. הוא נבנה כך שידע עליכם כמה שפחות. כאן מוסבר מה בדיוק.",
  },
  sections: [
    {
      heading: { en: "What we don't collect", he: "מה אנחנו לא אוספים" },
      paragraphs: [
        {
          en: "We never ask for your name, email or phone number. There are no accounts, no advertising and no tracking cookies, and we don't sell or share anything about you.",
          he: "אנחנו לא מבקשים שם, מייל או מספר טלפון. אין חשבונות, אין פרסומות ואין עוגיות מעקב, ואנחנו לא מוכרים ולא מעבירים שום מידע עליכם.",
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
          en: "the news edition you picked, in one small cookie that lasts a year",
          he: "מהדורת החדשות שבחרתם, בעוגייה קטנה אחת שנשמרת לשנה",
        },
        { en: "the end-of-season picks you made", he: "הניחושים שלכם לסוף העונה" },
        { en: "the Ask access code, if you entered one", he: "קוד הגישה לשאלות, אם הזנתם אותו" },
        {
          en: "whether you've seen the opening animation, until you close the tab",
          he: "אם כבר ראיתם את אנימציית הפתיחה, עד שתסגרו את הלשונית",
        },
      ],
    },
    {
      heading: { en: "Counting visits", he: "ספירת ביקורים" },
      paragraphs: [
        {
          en: "We count which pages are visited with Vercel Web Analytics, so we know what to improve. It uses no cookies and keeps nothing that identifies you. Anything typed into a web address, such as a question, is removed before a visit is counted.",
          he: "אנחנו סופרים אילו דפים נקראים בעזרת Vercel Web Analytics, כדי לדעת מה לשפר. הכלי לא משתמש בעוגיות ולא שומר שום דבר שמזהה אתכם. כל מה שהוקלד בכתובת הדף, כמו שאלה, נמחק לפני שהביקור נספר.",
        },
      ],
    },
    {
      heading: { en: "Questions you ask", he: "שאלות שאתם שואלים" },
      paragraphs: [
        {
          en: "When Ask Blaugrana is open, the question you type is sent to Anthropic, the company that makes the Claude AI, to write the answer. Its commercial terms don't let it train its models on what you send. We don't save your questions. Please don't type personal details into Ask.",
          he: "כששאלו את בלאוגרנה פתוח, השאלה שאתם מקלידים נשלחת ל־Anthropic, החברה שמפתחת את הבינה המלאכותית Claude, כדי לכתוב את התשובה. התנאים המסחריים שלה אוסרים עליה לאמן את המודלים שלה על מה שנשלח. אנחנו לא שומרים את השאלות שלכם. בבקשה אל תקלידו בשאלות פרטים אישיים.",
        },
        {
          en: "To stop abuse, the server counts how many questions come from your internet address in the last hour. That count lives only in the server's memory and is never stored.",
          he: "כדי למנוע ניצול לרעה, השרת סופר כמה שאלות הגיעו מכתובת האינטרנט שלכם בשעה האחרונה. הספירה נשמרת רק בזיכרון השרת, ולעולם לא נשמרת לצמיתות.",
        },
      ],
    },
    {
      heading: { en: "Who runs the site for us", he: "מי מפעיל את האתר עבורנו" },
      paragraphs: [
        {
          en: "The site is hosted by Vercel, and its football data and news are stored with Supabase. Like every web host, Vercel's servers see your internet (IP) address and keep short technical logs to run the site safely. Supabase holds only football data and news, nothing about visitors.",
          he: "האתר מתארח אצל Vercel, ונתוני הכדורגל והחדשות שלו שמורים אצל Supabase. כמו כל שירות אחסון, השרתים של Vercel רואים את כתובת האינטרנט (IP) שלכם ושומרים יומני מערכת קצרים כדי להפעיל את האתר בבטחה. ב־Supabase שמורים רק נתוני כדורגל וחדשות, בלי שום מידע על המבקרים.",
        },
      ],
    },
    {
      heading: { en: "Pictures from other sites", he: "תמונות מאתרים אחרים" },
      paragraphs: [
        {
          en: "News photos load straight from the outlet that published them, crests from football-data.org, and some photos from Wikimedia. Like any site, they see your internet address when your browser loads them. For news photos, your browser is told not to say which page you were on. Links to other sites follow those sites' own privacy rules.",
          he: "תמונות החדשות נטענות ישירות מכלי התקשורת שפרסם אותן, הסמלים מ־football-data.org וחלק מהתמונות מ־Wikimedia. כמו כל אתר, הם רואים את כתובת האינטרנט שלכם כשהדפדפן טוען אותן. בתמונות החדשות הדפדפן מקבל הוראה לא לציין מאיזה דף הגעתם. קישורים לאתרים אחרים כפופים לכללי הפרטיות של אותם אתרים.",
        },
      ],
    },
    {
      heading: { en: "Your rights", he: "הזכויות שלכם" },
      paragraphs: [
        {
          en: "Under Israel's Privacy Protection Law, and the GDPR for visitors in the European Union, you can ask what we hold about you, and ask us to correct or delete it. We keep nothing that identifies you, so there is usually nothing to hand over, but write to us and we'll answer.",
          he: "לפי חוק הגנת הפרטיות בישראל, ולפי ה־GDPR למבקרים מהאיחוד האירופי, אתם יכולים לשאול איזה מידע יש לנו עליכם, ולבקש לתקן או למחוק אותו. אנחנו לא שומרים שום דבר שמזהה אתכם, כך שבדרך כלל אין מה למסור, אבל כתבו לנו ונענה.",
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
    en: "By using Barça Brain you agree to these terms. They're short and in plain words on purpose.",
    he: "השימוש ב־Barça Brain מהווה הסכמה לתנאים האלה. הם קצרים וכתובים בפשטות בכוונה.",
  },
  sections: [
    {
      heading: { en: "An unofficial fan project", he: "פרויקט אוהדים לא רשמי" },
      paragraphs: [
        {
          en: "Barça Brain is made by a fan. It is not affiliated with, or endorsed by, FC Barcelona, La Liga, UEFA or any other club or league. Club names, crests and trademarks belong to their owners and appear only to show which team is which.",
          he: "Barça Brain נבנה בידי אוהד. הוא אינו קשור ל־FC ברצלונה, ללה ליגה, לאופ״א או לשום מועדון או ליגה אחרים, ואינו מטעמם. שמות המועדונים, הסמלים והסימנים המסחריים שייכים לבעליהם, ומופיעים רק כדי לזהות את הקבוצות.",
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
          en: "News summaries, translations, briefings and Ask's answers are written by AI. They are based on real reports and data, but AI still makes mistakes. Check the linked sources before relying on anything.",
          he: "סיכומי החדשות, התרגומים, התקצירים והתשובות בשאלו את בלאוגרנה נכתבים בידי בינה מלאכותית. הם מבוססים על דיווחים ונתונים אמיתיים, אבל בינה מלאכותית עדיין טועה. בדקו את המקורות המקושרים לפני שאתם סומכים על משהו.",
        },
      ],
    },
    {
      heading: { en: "Other people's work", he: "יצירות של אחרים" },
      paragraphs: [
        {
          en: "Headlines and news photos belong to the outlets that published them, and every story links to its source. Photos from Wikimedia keep their own licences, listed on the Credits page. If you own something shown here and want it removed or corrected, email us and we'll act quickly.",
          he: "הכותרות ותמונות החדשות שייכות לכלי התקשורת שפרסמו אותן, וכל ידיעה מקשרת למקור שלה. תמונות מ־Wikimedia נשארות תחת הרישיונות שלהן, שמפורטים בדף הקרדיטים. אם משהו שמוצג כאן שייך לכם ואתם רוצים שנסיר או נתקן אותו, כתבו לנו ונטפל בזה מהר.",
        },
      ],
    },
    {
      heading: { en: "Fair use", he: "שימוש הוגן" },
      paragraphs: [
        {
          en: "Please don't try to break or overload the site, copy it in bulk, get around Ask's access code or limits, or use Ask to produce anything harmful. We may block access that does.",
          he: "בבקשה אל תנסו לפרוץ או להעמיס על האתר, להעתיק אותו בכמויות, לעקוף את קוד הגישה או את המגבלות של שאלו את בלאוגרנה, או להשתמש בו כדי לייצר תוכן פוגעני. אנחנו עשויים לחסום גישה כזו.",
        },
      ],
    },
    {
      heading: { en: "Responsibility", he: "אחריות" },
      paragraphs: [
        {
          en: "As far as the law allows, we are not responsible for any loss caused by using the site or relying on it.",
          he: "ככל שהחוק מתיר, איננו אחראים לשום נזק שנגרם משימוש באתר או מהסתמכות עליו.",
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
    en: "We want every fan to be able to use Barça Brain, including people with disabilities. This statement explains what has been done, what still falls short, and how to reach us.",
    he: "אנחנו רוצים שכל אוהד ואוהדת יוכלו להשתמש ב־Barça Brain, כולל אנשים עם מוגבלות. ההצהרה הזו מסבירה מה נעשה, מה עדיין חסר ואיך לפנות אלינו.",
  },
  sections: [
    {
      heading: { en: "Our target", he: "היעד שלנו" },
      paragraphs: [
        {
          en: "We aim to meet Israeli Standard 5568, which is based on the Web Content Accessibility Guidelines (WCAG) 2.0 at level AA. The site was built with these rules in mind, but it has not had a formal accessibility audit yet, so some parts may fall short.",
          he: "אנחנו שואפים לעמוד בתקן הישראלי 5568, המבוסס על הנחיות הנגישות לתוכן באינטרנט (WCAG) 2.0 ברמה AA. האתר נבנה לפי הכללים האלה, אבל עדיין לא עבר בדיקת נגישות רשמית, ולכן ייתכן שחלקים ממנו אינם עומדים בהם במלואם.",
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
          en: "Animation is switched off when your device asks for reduced motion.",
          he: "האנימציות כבויות כשהמכשיר שלכם מוגדר להפחתת תנועה.",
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
          en: "News photos come from the outlets' own feeds without descriptions, so screen readers skip them. The headline beside each photo carries the story.",
          he: "תמונות החדשות מגיעות מכלי התקשורת בלי תיאור, ולכן קוראי מסך מדלגים עליהן. הכותרת שליד כל תמונה מספרת את הידיעה.",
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
          en: "If something is hard to use, tell us what it was and on which page, and we'll fix it as soon as we can. Our accessibility contact is the Barça Brain team.",
          he: "אם משהו קשה לשימוש, ספרו לנו מה ובאיזה דף, ונתקן בהקדם האפשרי. רכז הנגישות שלנו הוא צוות Barça Brain.",
        },
      ],
    },
  ],
  contact: { en: "Accessibility contact, the Barça Brain team:", he: "פנייה לרכז הנגישות, צוות Barça Brain:" },
};
