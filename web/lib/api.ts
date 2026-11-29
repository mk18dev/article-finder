import type {
  ApiError,
  DiscoveryResponse,
  DraftResponse,
  HealthResponse,
  Lang,
  SourceDraft,
  VerificationResponse,
} from "@/lib/types";

const API_URL = "/api";

export class ArticleFinderError extends Error {
  status: number;
  code: "auth" | "misconfigured" | "network" | "server" | "validation";

  constructor(message: string, status: number, code: ArticleFinderError["code"]) {
    super(message);
    this.name = "ArticleFinderError";
    this.status = status;
    this.code = code;
  }
}

function codeFor(status: number): ArticleFinderError["code"] {
  if (status === 401) return "auth";
  if (status === 503) return "misconfigured";
  if (status === 0) return "network";
  if (status >= 400 && status < 500) return "validation";
  return "server";
}

async function request<T>(body: Record<string, unknown>, key: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      credentials: "same-origin",
      cache: "no-store",
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ArticleFinderError("ارتباط با سرور برقرار نشد. اتصال شبکه را بررسی کن و دوباره تلاش کن.", 0, "network");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      (payload as ApiError | null)?.error ||
      (response.status === 401
        ? "کلید دسترسی معتبر نیست."
        : "سرور درخواست را کامل نکرد.");
    throw new ArticleFinderError(message, response.status, codeFor(response.status));
  }
  return payload as T;
}

export async function getHealth(): Promise<HealthResponse> {
  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ArticleFinderError("سرور در دسترس نیست.", 0, "network");
  }
  if (!response.ok) {
    throw new ArticleFinderError("سلامت سرویس خوانده نشد.", response.status, codeFor(response.status));
  }
  return (await response.json()) as HealthResponse;
}

export function discoverSources(
  input: { keyword: string; category: string; area: string; subject: string; limit: number },
  key: string,
  signal?: AbortSignal,
): Promise<DiscoveryResponse> {
  return request({ action: "discover_sources", language: "fa", ...input }, key, signal);
}

/** The evidence payload the verifier understands; the server revalidates every field. */
export function sourcePayload(draft: SourceDraft): Record<string, unknown> {
  const {
    id: _id,
    title: _title,
    authors: _authors,
    year: _year,
    type: _type,
    publisher: _publisher,
    venue: _venue,
    url: _url,
    ...rest
  } = draft;
  return rest;
}

export function verifySources(
  drafts: SourceDraft[],
  options: { cutoff: string; language: Lang; bibliography?: "apa" | "ieee" },
  key: string,
  signal?: AbortSignal,
): Promise<VerificationResponse> {
  return request(
    {
      action: "verify_sources",
      entries: drafts.map(sourcePayload),
      cutoff: options.cutoff,
      language: options.language,
      ...(options.bibliography ? { bibliography: options.bibliography } : {}),
    },
    key,
    signal,
  );
}

export function checkDraft(
  draft: string,
  manual: Record<string, { ok: boolean | null; note: string }>,
  language: Lang,
  key: string,
  signal?: AbortSignal,
): Promise<DraftResponse> {
  return request(
    { action: "check_draft", draft, manual, language },
    key,
    signal,
  );
}

export interface OpenAccessResult {
  doi: string;
  status: "gold" | "green" | "hybrid" | "bronze" | "closed" | "unknown";
  links: Array<{ label: string; url: string; license?: string | null; version?: string | null; host?: string }>;
  checkedAt: string;
}

/**
 * Read-only, unauthenticated lookup of open-access locations on OpenAlex. It
 * resolves links only; the user opens them and can drop the PDF into the viewer.
 */
export async function lookupOpenAccess(doi: string): Promise<OpenAccessResult> {
  const url = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}?mailto=article-finder@example.org`;
  let response: Response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" } });
  } catch {
    throw new ArticleFinderError("OpenAlex پاسخ نداد.", 0, "network");
  }
  if (response.status === 404) {
    return { doi, status: "unknown", links: [], checkedAt: new Date().toISOString() };
  }
  if (!response.ok) {
    throw new ArticleFinderError("وضعیت دسترسی آزاد خوانده نشد.", response.status, "server");
  }
  const data = (await response.json()) as {
    open_access?: { oa_status?: string; oa_url?: string };
    best_oa_location?: { pdf_url?: string; landing_page_url?: string; license?: string; version?: string };
    locations?: Array<{ pdf_url?: string; landing_page_url?: string; license?: string; version?: string }>;
  };

  const seen = new Set<string>();
  const links: OpenAccessResult["links"] = [];
  const push = (raw: string | undefined | null, label: string, license?: string, version?: string) => {
    if (!raw || !raw.startsWith("https://") || seen.has(raw)) return;
    seen.add(raw);
    let host = "";
    try {
      host = new URL(raw).hostname;
    } catch {
      return;
    }
    links.push({ label, url: raw, license: license ?? null, version: version ?? null, host });
  };

  const best = data.best_oa_location;
  push(best?.pdf_url, "PDF دسترسی آزاد", best?.license, best?.version);
  push(best?.landing_page_url, "صفحه‌ی ناشر", best?.license, best?.version);
  for (const location of data.locations ?? []) {
    push(location.pdf_url, "نسخه‌ی مخزن", location.license, location.version);
  }
  push(data.open_access?.oa_url, "نسخه‌ی آزاد");

  const status = (data.open_access?.oa_status as OpenAccessResult["status"]) ?? "unknown";
  return { doi, status, links: links.slice(0, 6), checkedAt: new Date().toISOString() };
}
