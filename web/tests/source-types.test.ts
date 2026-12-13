import { describe, expect, it } from "vitest";
import { sourceTypeLabel } from "@/lib/source-types";

// The badge used to print Crossref's slug verbatim, so a Persian record showed
// «journal-article» in the middle of Persian text. These tests pin the mapping
// to the taxonomy the backend already uses (scripts/verify_source.py) and the
// fallback for a type Crossref adds later.
const LATIN = /[A-Za-z]/;

describe("sourceTypeLabel", () => {
  it("names the five kinds the verifier classifies", () => {
    expect(sourceTypeLabel("journal-article")).toBe("مقالهٔ نشریه");
    expect(sourceTypeLabel("proceedings-article")).toBe("مقالهٔ کنفرانس");
    expect(sourceTypeLabel("book-chapter")).toBe("فصل کتاب");
    expect(sourceTypeLabel("monograph")).toBe("کتاب");
    expect(sourceTypeLabel("dissertation")).toBe("پایان‌نامه");
  });

  it("tolerates casing and stray spaces from the API", () => {
    expect(sourceTypeLabel("JOURNAL-ARTICLE")).toBe("مقالهٔ نشریه");
    expect(sourceTypeLabel("  Book ")).toBe("کتاب");
  });

  it("never echoes a Latin slug a reader cannot parse", () => {
    const known = [
      "journal-article",
      "proceedings-article",
      "book-chapter",
      "book",
      "monograph",
      "dissertation",
      "posted-content",
      "report",
      "dataset",
      "standard",
      "peer-review",
      "reference-entry",
      "other",
    ];
    for (const slug of known) {
      const label = sourceTypeLabel(slug);
      expect(label).not.toBe(slug);
      expect(LATIN.test(label)).toBe(false);
    }
  });

  it("uses the same Persian fallback as an empty type", () => {
    expect(sourceTypeLabel("")).toBe("نوع نامشخص");
    expect(sourceTypeLabel(null)).toBe("نوع نامشخص");
    expect(sourceTypeLabel(undefined)).toBe("نوع نامشخص");
    expect(sourceTypeLabel("a-kind-crossref-adds-in-2027")).toBe("نوع نامشخص");
  });
});
