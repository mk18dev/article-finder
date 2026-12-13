import { describe, expect, it } from "vitest";
import { sourcePayload } from "@/lib/api";
import type { SourceDraft } from "@/lib/types";

// S1, S2, S10 and the book/thesis S5 judgement are read from
// `judgements[step].evidence_url` (references/evidence-records.md:51-53,
// scripts/verify_source.py:374-389). The editor stores the URL as `url`, so
// the payload used to post a field the verifier never looks at and every
// judgement stayed «در انتظار» with complete evidence. These tests pin the
// wire shape on both sides of that boundary.
function draft(overrides: Partial<SourceDraft> = {}): SourceDraft {
  return {
    id: "draft-1",
    doi: "10.1000/a",
    title: "A journal paper",
    authors: ["A. Researcher"],
    year: 2025,
    type: "journal-article",
    publisher: "Journal of Tests",
    venue: "Journal of Tests",
    issns: ["1234-5678"],
    isbns: [],
    volume: "12",
    issue: "3",
    url: "https://example.org/a",
    category: "concept",
    keyword: "Survey + hybrid recommender systems",
    area: "data science",
    subject: "hybrid recommender systems",
    search_evidence: {
      query: "Survey + hybrid recommender systems",
      doi: "10.1000/a",
      url: "https://api.crossref.org/works/10.1000/a",
      searched_at: "2026-12-13T05:00:00Z",
    },
    specialized: true,
    specialization_evidence: null,
    tier: "B",
    tier_evidence: null,
    judgements: {},
    reading_evidence: {},
    blacklist_checks: [],
    indexing_evidence: [],
    ...overrides,
  };
}

describe("sourcePayload", () => {
  it("posts a judgement URL as evidence_url, the field the verifier reads", () => {
    const payload = sourcePayload(
      draft({
        judgements: {
          S1: {
            reviewed: true,
            reviewer_id: "reviewer-1",
            reviewed_at: "2026-12-13T05:00:00Z",
            url: "https://www.scopus.com/sourceid/21100830531",
            locator: "Source details",
            note: "Coverage and scope match the research area.",
            ok: true,
          },
        },
      }),
    );

    const judgement = (payload.judgements as Record<string, Record<string, unknown>>).S1;
    expect(judgement.evidence_url).toBe("https://www.scopus.com/sourceid/21100830531");
    expect(judgement).not.toHaveProperty("url");
    expect(judgement.ok).toBe(true);
    expect(judgement.reviewer_id).toBe("reviewer-1");
    expect(judgement.locator).toBe("Source details");
  });

  it("keeps url on reading evidence, which the verifier reads as url", () => {
    const payload = sourcePayload(
      draft({
        reading_evidence: {
          abstract: {
            reviewed: true,
            reviewer_id: "reviewer-1",
            reviewed_at: "2026-12-13T05:00:00Z",
            url: "https://example.org/a#abstract",
            locator: "Abstract",
            note: "Read the full abstract.",
          },
        },
      }),
    );

    const reading = (payload.reading_evidence as Record<string, Record<string, unknown>>).abstract;
    expect(reading.url).toBe("https://example.org/a#abstract");
    expect(reading).not.toHaveProperty("evidence_url");
  });

  it("drops presentation fields the server does not accept", () => {
    const payload = sourcePayload(draft());
    for (const key of ["id", "title", "authors", "year", "type", "publisher", "venue", "url"]) {
      expect(payload).not.toHaveProperty(key);
    }
    expect(payload.doi).toBe("10.1000/a");
    expect(payload.search_evidence).toBeDefined();
  });

  it("omits empty judgement slots instead of posting null records", () => {
    const payload = sourcePayload(draft({ judgements: { S1: undefined } }));
    expect(payload.judgements).toEqual({});
  });
});
