/**
 * Persian labels for the Crossref work type that the API passes through.
 *
 * The raw slug (`journal-article`) leaked into two Persian badges; a reader who
 * cannot parse Crossref's vocabulary saw an English token where a source kind
 * belongs. The backend already maps the same slugs to `journal | conference |
 * book_chapter | book | thesis` in `scripts/verify_source.py`, so the labels
 * below follow that taxonomy and only add the rarer Crossref kinds.
 *
 * An unknown slug stays unknown: «نوع نامشخص» is the same fallback the badge
 * used for an empty type, so nothing is invented for data Crossref does not
 * classify.
 */

const SOURCE_TYPE_LABELS: Readonly<Record<string, string>> = {
  "journal-article": "مقالهٔ نشریه",
  "proceedings-article": "مقالهٔ کنفرانس",
  "book-chapter": "فصل کتاب",
  book: "کتاب",
  monograph: "کتاب",
  "edited-book": "کتاب ویراسته",
  "reference-book": "کتاب مرجع",
  dissertation: "پایان‌نامه",
  "posted-content": "پیش‌چاپ",
  report: "گزارش",
  dataset: "مجموعه‌داده",
  standard: "استاندارد",
  "peer-review": "داوری همتا",
  "reference-entry": "مدخل مرجع",
  "journal-issue": "شمارهٔ نشریه",
  "journal-volume": "جلد نشریه",
  component: "جزء",
  grant: "کمک‌پژوهشی",
  other: "سایر",
};

/** Persian name for a Crossref type slug; «نوع نامشخص» when it is not one we know. */
export function sourceTypeLabel(type: string | null | undefined): string {
  const slug = (type ?? "").trim().toLowerCase();
  return SOURCE_TYPE_LABELS[slug] ?? "نوع نامشخص";
}
