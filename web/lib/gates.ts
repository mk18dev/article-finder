import type { GateStatus, StepKey } from "@/lib/types";

export interface Gate {
  key: StepKey;
  title: string;
  short: string;
  question: string;
  how: string;
  evidence: "judgement" | "search" | "automatic" | "type" | "identifiers" | "specialization" | "tier" | "reading";
  deckSteps: number[];
}

export const GATES: Gate[] = [
  {
    key: "S1",
    title: "حوزه",
    short: "حوزه",
    question: "آیا منبع در حوزه‌ی پژوهشی اعلام‌شده قرار دارد؟",
    how: "حوزه را ثبت کن و قضاوتت را با نشانی صفحه و یادداشت مستند کن.",
    evidence: "judgement",
    deckSteps: [5, 6, 7],
  },
  {
    key: "S2",
    title: "موضوع",
    short: "موضوع",
    question: "آیا منبع به موضوع دقیق پژوهش می‌خورد؟",
    how: "موضوع را ثبت کن؛ قضاوت نیازمند نشانی HTTPS، محل دقیق و یادداشت است.",
    evidence: "judgement",
    deckSteps: [6, 7, 8],
  },
  {
    key: "S3",
    title: "جست‌وجوی اجراشده",
    short: "جست‌وجو",
    question: "آیا عبارت جست‌وجو، نشانی نتیجه، DOI منطبق و زمان ثبت شده است؟",
    how: "عبارت باید «کلیدواژه‌ی مجاز + موضوع» باشد و رکورد جست‌وجو با DOI همین منبع بخواند.",
    evidence: "search",
    deckSteps: [8],
  },
  {
    key: "S4",
    title: "نوع منبع",
    short: "نوع",
    question: "آیا نوع منبع مجاز و مقطع آن مشخص است؟",
    how: "نوع از Crossref خوانده می‌شود؛ پایان‌نامه کارشناسی رد و مقطع ارشد/دکتری نیازمند مدرک است.",
    evidence: "automatic",
    deckSteps: [9, 10, 12, 23, 25],
  },
  {
    key: "S5",
    title: "ناشر و محل انتشار",
    short: "ناشر",
    question: "آیا ناشر یا محل انتشار معتبر است؟",
    how: "برای مقاله از Crossref و برای کتاب و پایان‌نامه از قضاوت مستند استفاده می‌شود.",
    evidence: "automatic",
    deckSteps: [10, 11, 12, 13, 14, 23, 25],
  },
  {
    key: "S6",
    title: "اعتبار نوع‌محور",
    short: "اعتبار",
    question: "آیا فهرست سیاه و نمایه‌سازی با شواهد رسمی بررسی شده است؟",
    how: "مقاله: سه بررسی ISSN در وزارت علوم، وزارت بهداشت و دانشگاه آزاد + یک نمایه معتبر. کنفرانس، پایان‌نامه و کتاب قاعده‌ی خودشان را دارند.",
    evidence: "type",
    deckSteps: [15, 16, 17, 18, 19, 21, 23, 24, 25, 26],
  },
  {
    key: "S7",
    title: "شناسه‌ها",
    short: "شناسه",
    question: "آیا شناسه‌های متناسب با نوع منبع کامل است؟",
    how: "مقاله: ISSN و جلد/شماره؛ کنفرانس: ویرایش و محل؛ کتاب: ISBN؛ پایان‌نامه: شناسه و مخزن.",
    evidence: "identifiers",
    deckSteps: [16, 23, 24, 25],
  },
  {
    key: "S8",
    title: "تخصص و سال",
    short: "تخصص",
    question: "آیا تخصصی‌بودن منبع و قاعده‌ی سال صریحاً بررسی شده است؟",
    how: "یک قضاوت صریح با مدرک؛ داده‌ی مفقود تأیید نیست.",
    evidence: "specialization",
    deckSteps: [20, 27, 28],
  },
  {
    key: "S9",
    title: "رتبه‌ی محاسبه‌شده",
    short: "رتبه",
    question: "آیا رتبه‌ی محاسبه‌شده به حد نصاب می‌رسد و با رتبه‌ی اعلامی می‌خواند؟",
    how: "رتبه را ابزار از شواهد نوع‌محور محاسبه می‌کند؛ ناسازگاری اعلامی و محاسبه‌شده یعنی رد.",
    evidence: "tier",
    deckSteps: [27, 28],
  },
  {
    key: "S10",
    title: "دسته",
    short: "دسته",
    question: "آیا دسته‌ی منبع (مفهوم، چالش، کاربرد، روش) درست ثبت شده است؟",
    how: "دسته را ثبت کن و قضاوت مستند را ضمیمه کن.",
    evidence: "judgement",
    deckSteps: [27, 28],
  },
  {
    key: "S11",
    title: "عمق مطالعه",
    short: "مطالعه",
    question: "آیا بخش‌های لازم واقعاً خوانده و ثبت شده است؟",
    how: "چکیده/مقدمه/نتیجه برای مقاله، دو فصل برای کتاب و پایان‌نامه، متن کامل برای دسته‌ی روش.",
    evidence: "reading",
    deckSteps: [22, 29, 30, 31, 32, 33],
  },
];

export const GATE_BY_KEY: Record<StepKey, Gate> = Object.fromEntries(
  GATES.map((gate) => [gate.key, gate]),
) as Record<StepKey, Gate>;

export const STEP_KEYS = GATES.map((gate) => gate.key);

/**
 * The verifier also returns S0, the integrity precondition. It is not one of
 * the eleven review gates, so it is reported beside them instead of inflating
 * the denominator a researcher is asked to fill.
 */
export const GATE_COUNT = STEP_KEYS.length;

export function gateSummary(steps: object): {
  verified: number;
  total: number;
  pending: number;
  integrity: GateStatus | "unknown";
} {
  const map = steps as Record<string, GateStatus | undefined>;
  const values = STEP_KEYS.map((key) => map[key]);
  return {
    verified: values.filter((value) => value === true).length,
    total: STEP_KEYS.length,
    pending: values.filter((value) => value !== true).length,
    integrity: map.S0 ?? "unknown",
  };
}
