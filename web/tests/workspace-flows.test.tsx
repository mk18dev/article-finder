import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";

const HEALTH = { ok: true, version: "1.1.0", auth_mode: "public", auth_configured: false };

type Pending = { resolve: (value: unknown) => void; reject: (reason?: unknown) => void };

let pending: Pending[] = [];
let health: () => Promise<unknown>;

function reply(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body };
}

function candidate(doi: string) {
  return {
    doi,
    title: `Paper ${doi}`,
    authors: ["Writer, A."],
    year: 2025,
    type: "journal-article",
    publisher: "Test Press",
    venue: "Test Journal",
    issns: [],
    isbns: [],
    volume: "",
    issue: "",
    url: `https://doi.org/${doi}`,
    search_evidence: {
      query: "Survey + test",
      doi,
      url: `https://api.crossref.org/works/${doi}`,
      searched_at: "2026-12-13T00:00:00Z",
    },
  };
}

function discovery(count: number) {
  const candidates = Array.from({ length: count }, (_, index) => candidate(`10.1000/${index + 1}`));
  return {
    ok: true,
    mode: "discovery",
    version: "1.1.0",
    query: "Survey + test",
    searched_at: "2026-12-13T00:00:00Z",
    provider: "crossref",
    total_returned: candidates.length,
    candidates,
    plan: [],
    disclaimer: "نامزد است، نه منبع تأییدشده.",
  };
}

function verification() {
  return {
    ok: true,
    mode: "sources",
    version: "1.1.0",
    language: "fa",
    summary: { approved: 1, pending: 1, rejected: 0, errors: 0 },
    results: [],
    errors: [],
    table_markdown: "",
    s6_checklist_markdown: "",
    disclaimer: "شاهد، نه شعار.",
  };
}

function draftReport() {
  return {
    ok: true,
    mode: "draft",
    version: "1.1.0",
    language: "fa",
    summary: {
      approved_sections: 1,
      total_sections: 1,
      passed: 3,
      failed: 0,
      pending: 0,
      total_checks: 3,
    },
    sections: [],
    checks: [],
    table_markdown: "",
    disclaimer: "شاهد، نه شعار.",
  };
}

function installFetch(options: { failHealth?: boolean; authMode?: string } = {}) {
  pending = [];
  health = async () =>
    options.failHealth
      ? Promise.reject(new TypeError("network down"))
      : reply({ ...HEALTH, auth_mode: options.authMode ?? "public" });
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: unknown, init?: { method?: string; signal?: AbortSignal }) => {
      if (!init || (init.method ?? "GET") !== "POST") return health();
      return new Promise<unknown>((resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("The request was aborted.", "AbortError")),
        );
        pending.push({ resolve, reject });
      });
    }),
  );
}

async function answer(body: unknown, status = 200) {
  await waitFor(() => expect(pending.length).toBeGreaterThan(0));
  pending[pending.length - 1].resolve(reply(body, status));
}

function Probe() {
  const w = useWorkspace();
  return (
    <div>
      <output data-testid="step">{w.state.step}</output>
      <output data-testid="busy">{w.state.busy}</output>
      <output data-testid="error">{w.state.error ?? ""}</output>
      <output data-testid="candidates">{w.state.candidates.length}</output>
      <output data-testid="selected">{w.state.selected.length}</output>
      <output data-testid="drafts">{w.state.drafts.length}</output>
      <output data-testid="verification">{w.state.verification ? "yes" : "no"}</output>
      <output data-testid="draft-result">{w.state.draftResult ? "yes" : "no"}</output>
      <output data-testid="key-dialog">{String(w.keyDialogOpen)}</output>
      <output data-testid="health-error">{w.healthError ?? ""}</output>
      <output data-testid="sessions">{w.sessions.length}</output>
      <output data-testid="active-topic">{w.state.form.topic}</output>
      <output data-testid="areas">{w.state.drafts.map((draft) => draft.area).join(",")}</output>

      <button type="button" onClick={() => w.setForm({ topic: "alpha" })}>
        نوشتن موضوع
      </button>
      <button type="button" onClick={() => void w.runDiscovery()}>
        جست‌وجو
      </button>
      <button type="button" onClick={() => void w.runVerify()}>
        اعتبارسنجی
      </button>
      <button type="button" onClick={() => void w.runDraftCheck({})}>
        بررسی پیش‌نویس
      </button>
      <button type="button" onClick={() => w.addSelected()}>
        افزودن
      </button>
      <button type="button" onClick={() => w.reset()}>
        بازنشانی
      </button>
      <button type="button" onClick={() => w.setApiKey("secret-key")}>
        ذخیره‌ی کلید
      </button>
      <button type="button" onClick={() => w.setStep(-5)}>
        گام منفی
      </button>
      <button type="button" onClick={() => w.setStep(9)}>
        گام بزرگ
      </button>
      <button type="button" onClick={() => w.openSession()}>
        پژوهش تازه
      </button>
      {w.sessions.map((session, index) => (
        <span key={session.id}>
          <button type="button" onClick={() => w.selectSession(session.id)}>
            رفتن {index}
          </button>
          <button type="button" onClick={() => w.closeSession(session.id)}>
            بستن {index}
          </button>
        </span>
      ))}
      {w.state.candidates.map((item) => (
        <button key={item.doi} type="button" onClick={() => w.toggleCandidate(item.doi)}>
          {item.doi}
        </button>
      ))}
      {w.state.drafts.map((draft) => (
        <span key={draft.id}>
          <button type="button" onClick={() => w.updateDraft(draft.id, { area: "edited" })}>
            ویرایش {draft.doi}
          </button>
          <button type="button" onClick={() => w.setActive(draft.id)}>
            فعال {draft.doi}
          </button>
          <button type="button" onClick={() => w.removeDraft(draft.id)}>
            حذف {draft.doi}
          </button>
        </span>
      ))}
    </div>
  );
}

function renderWorkspace() {
  return render(
    <ToastProvider>
      <WorkspaceProvider>
        <Probe />
      </WorkspaceProvider>
    </ToastProvider>,
  );
}

async function ready() {
  renderWorkspace();
  await waitFor(() => expect(screen.getByTestId("sessions").textContent).toBe("1"));
}

async function search(count = 2) {
  fireEvent.click(screen.getByText("نوشتن موضوع"));
  fireEvent.click(screen.getByText("جست‌وجو"));
  await answer(discovery(count));
  await waitFor(() => expect(screen.getByTestId("step").textContent).toBe("1"));
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("workspace discovery", () => {
  beforeEach(() => installFetch());

  it("fills the paper that asked and keeps the four-source ceiling", async () => {
    await ready();
    await search(6);
    expect(screen.getByTestId("candidates").textContent).toBe("6");
    expect(screen.getByTestId("selected").textContent).toBe("4");
    expect(screen.getByTestId("busy").textContent).toBe("idle");
  });

  it("refuses a fifth source and lets a draft be edited or removed", async () => {
    await ready();
    await search(6);
    fireEvent.click(screen.getByText("10.1000/5"));
    expect(screen.getByTestId("selected").textContent).toBe("4");

    fireEvent.click(screen.getByText("افزودن"));
    expect(screen.getByTestId("drafts").textContent).toBe("4");

    fireEvent.click(screen.getByText("ویرایش 10.1000/1"));
    expect(screen.getByTestId("areas").textContent).toContain("edited");
    fireEvent.click(screen.getByText("فعال 10.1000/1"));
    fireEvent.click(screen.getByText("حذف 10.1000/1"));
    expect(screen.getByTestId("drafts").textContent).toBe("3");
  });

  it("refuses to search without a topic and never calls the API", async () => {
    await ready();
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(pending).toHaveLength(0);
    expect(screen.getByTestId("step").textContent).toBe("0");
  });

  it("reports an empty answer instead of pretending it found something", async () => {
    await ready();
    await search(0);
    expect(screen.getByTestId("candidates").textContent).toBe("0");
    expect(screen.getByTestId("step").textContent).toBe("1");
  });

  it("shows a busy answer as retryable and does not ask for a key", async () => {
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await answer({ ok: false, error: "شلوغ است", code: "busy" }, 429);
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(screen.getByTestId("error").textContent).toBe("شلوغ است");
    expect(screen.getByTestId("key-dialog").textContent).toBe("false");
  });

  it("opens the key dialog only for a real authentication failure", async () => {
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await answer({ ok: false, error: "کلید معتبر نیست", code: "auth" }, 401);
    await waitFor(() => expect(screen.getByTestId("key-dialog").textContent).toBe("true"));
  });

  it("turns a dropped connection into a network error", async () => {
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(pending).toHaveLength(1));
    pending[0].reject(new TypeError("connection reset"));
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(screen.getByTestId("error").textContent).toContain("ارتباط");
  });

  it("keeps a clear message when the error body is not JSON", async () => {
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(pending).toHaveLength(1));
    pending[0].resolve({
      ok: false,
      status: 500,
      json: async () => {
        throw new SyntaxError("not json");
      },
    });
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(screen.getByTestId("error").textContent).toContain("کامل نکرد");
  });

  it("ignores a late answer from a search the reader replaced", async () => {
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(pending).toHaveLength(1));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(pending).toHaveLength(2));

    pending[1].resolve(reply(discovery(1)));
    await waitFor(() => expect(screen.getByTestId("candidates").textContent).toBe("1"));

    pending[0].resolve(reply(discovery(3)));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByTestId("candidates").textContent).toBe("1");
  });
});

describe("workspace gates and verdicts", () => {
  beforeEach(() => installFetch());

  it("carries a candidate selection into editable drafts without duplicates", async () => {
    await ready();
    await search(2);
    fireEvent.click(screen.getByText("افزودن"));
    expect(screen.getByTestId("drafts").textContent).toBe("2");
    expect(screen.getByTestId("step").textContent).toBe("2");

    fireEvent.click(screen.getByText("افزودن"));
    expect(screen.getByTestId("drafts").textContent).toBe("2");

    fireEvent.click(screen.getByText("10.1000/1"));
    expect(screen.getByTestId("selected").textContent).toBe("1");
    fireEvent.click(screen.getByText("10.1000/1"));
    expect(screen.getByTestId("selected").textContent).toBe("2");
  });

  it("lands on the result step after a successful verification", async () => {
    await ready();
    await search(2);
    fireEvent.click(screen.getByText("افزودن"));
    fireEvent.click(screen.getByText("اعتبارسنجی"));
    await answer(verification());
    await waitFor(() => expect(screen.getByTestId("verification").textContent).toBe("yes"));
    expect(screen.getByTestId("step").textContent).toBe("3");
    expect(screen.getByTestId("busy").textContent).toBe("idle");
  });

  it("keeps the gate step and the drafts when verification is refused as busy", async () => {
    await ready();
    await search(2);
    fireEvent.click(screen.getByText("افزودن"));
    fireEvent.click(screen.getByText("اعتبارسنجی"));
    await answer({ ok: false, error: "ظرفیت پر است", code: "busy" }, 503);
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(screen.getByTestId("step").textContent).toBe("2");
    expect(screen.getByTestId("drafts").textContent).toBe("2");
    expect(screen.getByTestId("key-dialog").textContent).toBe("false");
  });

  it("does not verify a paper with no drafts", async () => {
    await ready();
    fireEvent.click(screen.getByText("اعتبارسنجی"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(pending).toHaveLength(0);
    expect(screen.getByTestId("step").textContent).toBe("0");
  });

  it("stores a draft report and recovers from a failed one", async () => {
    await ready();
    fireEvent.click(screen.getByText("بررسی پیش‌نویس"));
    await answer(draftReport());
    await waitFor(() => expect(screen.getByTestId("draft-result").textContent).toBe("yes"));

    fireEvent.click(screen.getByText("بررسی پیش‌نویس"));
    await answer({ ok: false, error: "شلوغ است", code: "busy" }, 429);
    await waitFor(() => expect(screen.getByTestId("busy").textContent).toBe("idle"));
    expect(screen.getByTestId("error").textContent).toBe("شلوغ است");
  });
});

describe("workspace shell", () => {
  it("opens the key dialog when the server requires a key", async () => {
    installFetch({ authMode: "key_required" });
    await ready();
    await waitFor(() => expect(screen.getByTestId("key-dialog").textContent).toBe("true"));
  });

  it("survives a health probe that fails", async () => {
    installFetch({ failHealth: true });
    renderWorkspace();
    await waitFor(() => expect(screen.getByTestId("health-error").textContent).toContain("در دسترس نیست"));
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    expect(screen.getByTestId("active-topic").textContent).toBe("alpha");
  });

  it("clamps the step, keeps the key in session storage and resets the paper", async () => {
    installFetch();
    await ready();
    fireEvent.click(screen.getByText("گام منفی"));
    expect(screen.getByTestId("step").textContent).toBe("0");
    fireEvent.click(screen.getByText("گام بزرگ"));
    expect(screen.getByTestId("step").textContent).toBe("3");

    fireEvent.click(screen.getByText("ذخیره‌ی کلید"));
    expect(sessionStorage.getItem("article-finder-key")).toBe("secret-key");

    fireEvent.click(screen.getByText("بازنشانی"));
    expect(screen.getByTestId("step").textContent).toBe("0");
    expect(screen.getByTestId("active-topic").textContent).toBe("");
  });

  it("keeps a replacement paper when the last tab is closed", async () => {
    installFetch();
    await ready();
    fireEvent.click(screen.getByText("پژوهش تازه"));
    expect(screen.getByTestId("sessions").textContent).toBe("2");
    fireEvent.click(screen.getByText("بستن 1"));
    expect(screen.getByTestId("sessions").textContent).toBe("1");
    fireEvent.click(screen.getByText("بستن 0"));
    expect(screen.getByTestId("sessions").textContent).toBe("1");
    expect(screen.getByTestId("active-topic").textContent).toBe("");
  });

  it("drops an answer that arrives after its paper was closed", async () => {
    installFetch();
    await ready();
    fireEvent.click(screen.getByText("نوشتن موضوع"));
    fireEvent.click(screen.getByText("جست‌وجو"));
    await waitFor(() => expect(pending).toHaveLength(1));
    fireEvent.click(screen.getByText("بستن 0"));
    await waitFor(() => expect(screen.getByTestId("sessions").textContent).toBe("1"));
    pending[0].resolve(reply(discovery(2)));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByTestId("candidates").textContent).toBe("0");
    expect(screen.getByTestId("busy").textContent).toBe("idle");
  });
});
