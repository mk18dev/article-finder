import type { StepKey } from "@/lib/types";

export interface DeckStep {
  step: number | null;
  page: number;
  title: string;
  description: string;
  phase: string;
  chapter: 0 | 1 | 2;
  gates: StepKey[];
}

/**
 * The 53 numbered steps of the course deck, page by page, matching
 * `references/slide-coverage.md`. The deck itself is not redistributed.
 */
export const DECK: DeckStep[] = [
  { step: null, page: 1, title: "صفحه‌ی عنوان", description: "روش پژوهش و ارائه", phase: "پیش‌درآمد", chapter: 0, gates: [] },
  { step: null, page: 2, title: "فهرست", description: "دو فصل: روش جست‌وجو و نگارش مقاله", phase: "پیش‌درآمد", chapter: 0, gates: [] },
  { step: null, page: 3, title: "کتاب مرجع", description: "شیوه‌ی ارائه‌ی مطالب علمی و فنی", phase: "پیش‌درآمد", chapter: 0, gates: [] },
  { step: null, page: 4, title: "شروع فصل اول", description: "روش جست‌وجو", phase: "پیش‌درآمد", chapter: 0, gates: [] },
  { step: null, page: 5, title: "فهرست فصل اول", description: "چهار موضوع اصلی جست‌وجو", phase: "پیش‌درآمد", chapter: 0, gates: [] },
  { step: 1, page: 6, title: "مفهوم پژوهش", description: "پژوهش چیست و چه انتظاری از آن داریم", phase: "پیش‌نیاز", chapter: 1, gates: [] },
  { step: 2, page: 7, title: "انواع پژوهش", description: "دسته‌بندی پژوهش بر اساس هدف و روش", phase: "پیش‌نیاز", chapter: 1, gates: [] },
  { step: 3, page: 8, title: "پیش‌نیازهای پژوهش", description: "شرط‌های شروع یک پژوهش قابل دفاع", phase: "پیش‌نیاز", chapter: 1, gates: [] },
  { step: 4, page: 9, title: "گام‌های اجرای پژوهش", description: "از طرح پرسش تا انتشار", phase: "حوزه و موضوع", chapter: 1, gates: [] },
  { step: 5, page: 10, title: "تعیین حوزه", description: "حوزه‌ی پژوهش را روشن و محدود کن", phase: "حوزه و موضوع", chapter: 1, gates: ["S1", "S2", "S10"] },
  { step: 6, page: 11, title: "تعیین موضوع", description: "موضوع دقیق و قابل جست‌وجو", phase: "حوزه و موضوع", chapter: 1, gates: ["S1", "S2", "S10"] },
  { step: 7, page: 12, title: "انتخاب منبع", description: "منبع باید به موضوع بخورد، نه فقط معروف باشد", phase: "حوزه و موضوع", chapter: 1, gates: ["S1", "S2"] },
  { step: 8, page: 13, title: "کلیدواژه‌های جست‌وجو", description: "ترکیب کلیدواژه‌ی مجاز و موضوع پژوهش", phase: "حوزه و موضوع", chapter: 1, gates: ["S3"] },
  { step: 9, page: 14, title: "اعتبارسنجی", description: "چرا اعتبار منبع پیش از خواندن مهم است", phase: "اعتبارسنجی", chapter: 1, gates: ["S4"] },
  { step: 10, page: 15, title: "اعتبار مقاله‌ی کنفرانس", description: "مجموعه‌مقالات و ناشر آن", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6", "S7"] },
  { step: 11, page: 16, title: "ناشر مجموعه‌مقالات", description: "ناشر معتبر و نمایه‌ی مجموعه", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6"] },
  { step: 12, page: 17, title: "اعتبار مقاله‌ی مجله", description: "مجله، ناشر و شماره", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6"] },
  { step: 13, page: 18, title: "جلد، شماره و نوبت", description: "شناسه‌های انتشار مجله", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S7"] },
  { step: 14, page: 19, title: "ناشر مجله", description: "ناشر و جایگاه انتشار", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6"] },
  { step: 15, page: 20, title: "نمایه‌کننده‌ی مجله", description: "چه کسی مجله را نمایه کرده است", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6"] },
  { step: 16, page: 21, title: "نمایه‌ی ISI", description: "بررسی نمایه و شناسه", phase: "اعتبارسنجی", chapter: 1, gates: ["S6", "S7"] },
  { step: 17, page: 22, title: "نمایه‌ی ISI (۲)", description: "تفاوت نمایه و ادعای نمایه", phase: "اعتبارسنجی", chapter: 1, gates: ["S6"] },
  { step: 18, page: 23, title: "نمایه‌ی ISI (۳)", description: "فهرست سیاه و هشدارها", phase: "اعتبارسنجی", chapter: 1, gates: ["S6"] },
  { step: 19, page: 24, title: "نمایه‌ی ISI (۴)", description: "منبع رسمی بررسی، نه شنیده‌ها", phase: "اعتبارسنجی", chapter: 1, gates: ["S6"] },
  { step: 20, page: 25, title: "زمان انتشار مجله", description: "قاعده‌ی سال بر اساس دسته", phase: "اعتبارسنجی", chapter: 1, gates: ["S8"] },
  { step: 21, page: 26, title: "سایت معتبر", description: "نشانی رسمی و قابل بررسی", phase: "اعتبارسنجی", chapter: 1, gates: [] },
  { step: 22, page: 27, title: "دریافت مقاله", description: "مسیر قانونی متن کامل", phase: "اعتبارسنجی", chapter: 1, gates: ["S11"] },
  { step: 23, page: 28, title: "اعتبار پایان‌نامه", description: "مقطع، دانشگاه و مخزن", phase: "اعتبارسنجی", chapter: 1, gates: ["S4", "S5", "S6"] },
  { step: 24, page: 29, title: "اعتبار پایان‌نامه (۲)", description: "رکورد رسمی و شناسه", phase: "اعتبارسنجی", chapter: 1, gates: ["S4", "S6"] },
  { step: 25, page: 30, title: "اعتبار کتاب", description: "ناشر، شناسه و رکورد", phase: "اعتبارسنجی", chapter: 1, gates: ["S4", "S5", "S6"] },
  { step: 26, page: 31, title: "مقاله‌ی کتاب", description: "فصل کتاب با کتاب اصلی یکی نیست", phase: "اعتبارسنجی", chapter: 1, gates: ["S5", "S6"] },
  { step: 27, page: 32, title: "رتبه‌بندی منابع", description: "رتبه از شواهد می‌آید، نه از ادعا", phase: "اعتبارسنجی", chapter: 1, gates: ["S9", "S10"] },
  { step: 28, page: 33, title: "دسته‌های رتبه‌بندی", description: "مفهوم، چالش، کاربرد، روش", phase: "اعتبارسنجی", chapter: 1, gates: ["S9", "S10"] },
  { step: 29, page: 34, title: "تحلیل مفهومی", description: "مفهوم اصلی منبع را بیرون بکش", phase: "مطالعه", chapter: 1, gates: ["S11"] },
  { step: 30, page: 35, title: "شناسایی چالش", description: "مسئله‌ی حل‌نشده را پیدا کن", phase: "مطالعه", chapter: 1, gates: ["S11"] },
  { step: 31, page: 36, title: "شناسایی چالش (۲)", description: "چالش را به پرسش پژوهش وصل کن", phase: "مطالعه", chapter: 1, gates: ["S11"] },
  { step: 32, page: 37, title: "بررسی کاربرد", description: "کاربرد واقعی و محدودیت‌ها", phase: "مطالعه", chapter: 1, gates: ["S11"] },
  { step: 33, page: 38, title: "بررسی روش", description: "روش، داده و تکرارپذیری", phase: "مطالعه", chapter: 1, gates: ["S11"] },
  { step: null, page: 39, title: "شروع فصل دوم", description: "نگارش مقاله", phase: "نگارش", chapter: 0, gates: [] },
  { step: null, page: 40, title: "فهرست فصل دوم", description: "ده بخش استاندارد مقاله", phase: "نگارش", chapter: 0, gates: [] },
  { step: 34, page: 41, title: "عنوان", description: "دقیق، کوتاه، بدون ادعای اضافه", phase: "نگارش", chapter: 2, gates: [] },
  { step: 35, page: 42, title: "عنوان (۲)", description: "قواعد شمارش واژه و ساختار", phase: "نگارش", chapter: 2, gates: [] },
  { step: 36, page: 43, title: "چکیده", description: "کل مقاله در یک پاراگراف", phase: "نگارش", chapter: 2, gates: [] },
  { step: 37, page: 44, title: "چکیده (۲)", description: "بدون ارجاع، جدول و عدد اضافه", phase: "نگارش", chapter: 2, gates: [] },
  { step: 38, page: 45, title: "کلیدواژه‌ها", description: "واژه‌های قابل نمایه‌شدن", phase: "نگارش", chapter: 2, gates: [] },
  { step: 39, page: 46, title: "وابستگی سازمانی", description: "نویسنده و سازمان به‌روز", phase: "نگارش", chapter: 2, gates: [] },
  { step: 40, page: 47, title: "مقدمه", description: "مسئله، ضرورت و هدف", phase: "نگارش", chapter: 2, gates: [] },
  { step: 41, page: 48, title: "مقدمه (۲)", description: "از کلی به مسئله‌ی دقیق", phase: "نگارش", chapter: 2, gates: [] },
  { step: 42, page: 49, title: "مقدمه (۳)", description: "شکاف پژوهشی و پرسش", phase: "نگارش", chapter: 2, gates: [] },
  { step: 43, page: 50, title: "مقدمه (۴)", description: "بدون نتیجه‌گیری زودهنگام", phase: "نگارش", chapter: 2, gates: [] },
  { step: 44, page: 51, title: "پیشینه‌ی پژوهش", description: "مقایسه‌ی کارهای پیشین", phase: "نگارش", chapter: 2, gates: [] },
  { step: 45, page: 52, title: "پیشینه‌ی پژوهش (۲)", description: "ارجاع دقیق و بی‌طرف", phase: "نگارش", chapter: 2, gates: [] },
  { step: 46, page: 53, title: "روش‌شناسی", description: "روش، ابزار و جامعه", phase: "نگارش", chapter: 2, gates: [] },
  { step: 47, page: 54, title: "جامعه‌ی آماری", description: "نمونه، حجم و روش نمونه‌گیری", phase: "نگارش", chapter: 2, gates: [] },
  { step: 48, page: 55, title: "جامعه‌ی آماری (۲)", description: "روایی و پایایی ابزار", phase: "نگارش", chapter: 2, gates: [] },
  { step: 49, page: 56, title: "یافته‌ها", description: "داده‌ها بدون تفسیر اضافه", phase: "نگارش", chapter: 2, gates: [] },
  { step: 50, page: 57, title: "یافته‌ها (۲)", description: "جدول و شکل خوانا", phase: "نگارش", chapter: 2, gates: [] },
  { step: 51, page: 58, title: "نتیجه‌گیری", description: "پاسخ پرسش، نه تکرار یافته", phase: "نگارش", chapter: 2, gates: [] },
  { step: 52, page: 59, title: "نتیجه‌گیری (۲)", description: "محدودیت و پیشنهاد", phase: "نگارش", chapter: 2, gates: [] },
  { step: 53, page: 60, title: "منابع", description: "تطبیق هر ارجاع با یک منبع واقعی", phase: "نگارش", chapter: 2, gates: [] },
];

export const DECK_PHASES = Array.from(new Set(DECK.map((item) => item.phase)));

export function deckForGate(key: StepKey): DeckStep[] {
  return DECK.filter((item) => item.gates.includes(key));
}
