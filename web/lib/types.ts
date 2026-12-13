export type StepKey =
  | "S1"
  | "S2"
  | "S3"
  | "S4"
  | "S5"
  | "S6"
  | "S7"
  | "S8"
  | "S9"
  | "S10"
  | "S11";

export type GateStatus = true | false | null;
export type Category = "concept" | "challenge" | "application" | "methodology";
export type Lang = "fa" | "en";
export type Tier = "A" | "B" | "C" | "D";

export interface EvidenceRecord {
  reviewed?: boolean;
  reviewer_id?: string;
  reviewed_at?: string;
  url?: string;
  locator?: string;
  note?: string;
  ok?: boolean | null;
  [key: string]: unknown;
}

export interface Candidate {
  doi: string;
  title: string;
  authors: string[];
  year: number | null;
  type: string;
  publisher: string;
  venue: string;
  issns: string[];
  isbns: string[];
  volume: string;
  issue: string;
  url: string;
  search_evidence: {
    query: string;
    doi: string;
    url: string;
    searched_at: string;
  };
}

export interface DiscoveryResponse {
  ok: true;
  mode: "discovery";
  version: string;
  query: string;
  searched_at: string;
  provider: string;
  total_returned: number;
  candidates: Candidate[];
  plan: Array<Record<string, unknown>>;
  disclaimer: string;
}

/**
 * One editable source record. The verifier is the source of truth: the UI only
 * collects evidence and renders the verdict returned by `/api`.
 */
export interface SourceDraft {
  id: string;
  doi: string;
  title: string;
  authors: string[];
  year: number | null;
  type: string;
  publisher: string;
  venue: string;
  issns: string[];
  isbns: string[];
  volume: string;
  issue: string;
  url: string;
  category: Category;
  keyword: string;
  area: string;
  subject: string;
  search_evidence: Candidate["search_evidence"];
  specialized: boolean | null;
  specialization_evidence: EvidenceRecord | null;
  tier: Tier | "";
  tier_evidence: EvidenceRecord | null;
  quartile?: string;
  quartile_source?: string;
  conference_scope?: string;
  conference_series_established?: boolean;
  degree?: string;
  degree_evidence?: EvidenceRecord | null;
  judgements: Partial<Record<StepKey, EvidenceRecord>>;
  reading_evidence: Partial<Record<string, EvidenceRecord>>;
  blacklist_checks: EvidenceRecord[];
  indexing_evidence: EvidenceRecord[];
  journal_number?: string;
  issues_per_year?: string;
  journal_number_evidence?: EvidenceRecord | null;
  calendar_year_volume?: boolean;
  conference_edition?: string;
  conference_venue?: string;
  conference_evidence?: EvidenceRecord | null;
  main_book?: boolean;
  book_evidence?: EvidenceRecord | null;
  book_s6_evidence?: EvidenceRecord | null;
  record_id?: string;
  institution?: string;
  repository_url?: string;
  thesis_evidence?: EvidenceRecord | null;
  thesis_repository_evidence?: EvidenceRecord | null;
  [key: string]: unknown;
}

export interface EvaluatedStep {
  article: Record<string, unknown>;
  steps: Record<StepKey, GateStatus>;
  verdict: "approved" | "pending" | "rejected";
  verified_steps: number;
  total_steps: number;
}

export interface VerificationResponse {
  ok: true;
  mode: "sources";
  version: string;
  language: Lang;
  summary: {
    approved: number;
    pending: number;
    rejected: number;
    errors: number;
  };
  results: EvaluatedStep[];
  errors: Array<{ doi: string; message: string }>;
  table_markdown: string;
  s6_checklist_markdown: string;
  disclaimer: string;
}

export interface DraftCheck {
  id: string;
  section: string;
  ok: boolean | null;
  detail: string;
  label: string;
  step: string;
  page: string;
}

export interface DraftSection {
  id: string;
  title: string;
  passed: number;
  failed: number;
  pending: number;
  total: number;
  verdict: "approved" | "pending" | "rejected";
}

export interface DraftResponse {
  ok: true;
  mode: "draft";
  version: string;
  language: Lang;
  summary: {
    approved_sections: number;
    total_sections: number;
    passed: number;
    failed: number;
    pending: number;
    total_checks: number;
  };
  sections: DraftSection[];
  checks: DraftCheck[];
  table_markdown: string;
  disclaimer: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  version: string;
  capabilities: string[];
  auth_mode: "public" | "key_required" | "misconfigured";
  auth_configured: boolean;
}

export interface ApiError {
  ok: false;
  error: string;
  code?: "auth" | "misconfigured" | "busy" | "rate" | "validation" | "server" | string;
}

export interface OpenAccessLink {
  label: string;
  url: string;
  license?: string | null;
  version?: string | null;
  host?: string;
}
