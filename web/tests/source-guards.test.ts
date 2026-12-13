import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

// A regression guard for the two review findings that only show up when the
// data changes: a hard-coded gate count and duplicate test ids.
describe("workspace source", () => {
  const source = read("../components/Workspace.tsx");

  it("does not hard-code the gate count", () => {
    expect(source).toContain("const TOTAL_GATES = GATE_COUNT");
    expect(source).not.toMatch(/max=\{11\}/);
    expect(source).not.toMatch(/\|\|\s*11\b/);
  });

  it("counts the eleven review gates, not the verifier's S0 precondition", () => {
    // The engine returns twelve keys (S0 + S1..S11); the UI must not show
    // "x of 12" against a checklist that only has eleven rows.
    expect(source).not.toContain("verified_steps");
    expect(source).not.toContain("total_steps");
    expect(source).toContain("gateSummary(");
  });

  it("gives each verification button its own test id", () => {
    expect(source).toContain('data-testid="verify-gates"');
    expect(source).toContain('data-testid="verify-summary"');
    expect(source.match(/data-testid="verify"/g)).toBeNull();
  });

  it("labels a source type in Persian instead of printing the Crossref slug", () => {
    expect(source).toContain("sourceTypeLabel(");
    expect(source).not.toContain("{draft.type}");
    expect(source).not.toMatch(/candidate\.type\s*\|\|/);
  });

  it("shows the session outcome as a shape, not only a colour", () => {
    // The strip used to be a 2px colour dot: approved, rejected and pending
    // were the same dot in different hues. Each outcome now has its own icon
    // and keeps the screen-reader label.
    expect(source).toContain("function OutcomeMark(");
    expect(source).not.toMatch(/size-2 shrink-0 rounded-full/);
    expect(source).toContain("OUTCOME_MARK");
    expect(source).toContain("OUTCOME_LABEL[session.outcome]");
    for (const outcome of ["approved", "pending", "rejected", "open"]) {
      expect(source).toContain(`${outcome}: {`);
    }
    // Rejected must not borrow the close button's bare X: on one tab strip the
    // outcome and the dismissal would be the same glyph.
    expect(source).toContain("rejected: { icon: CircleX");
    expect(source).toContain('<X className="size-3.5" />');
  });

  it("keeps the hidden labels inside the scrolling strip", () => {
    // The sr-only spans are absolutely positioned. Without a positioned
    // scroller their containing block is the page, which widened a 390px phone
    // to 611px (measured) and made the whole screen scroll sideways.
    expect(source).toMatch(/className="relative flex items-center gap-2 overflow-x-auto/);
  });

  it("says which gates are still pending", () => {
    expect(source).toContain('data-testid="gate-reasons"');
    expect(source).toContain("شاهد ناقص برای:");
    expect(source).toContain("دروازه‌های ردشده:");
  });
});

describe("footer disclosure", () => {
  const app = read("../src/App.tsx");
  const notice = read("../components/vitals-notice.tsx");

  it("renders the vitals notice and names the four metrics", () => {
    expect(app).toContain("<VitalsNotice />");
    expect(notice).toContain('data-testid="vitals-notice"');
    for (const metric of ["TTFB", "FCP", "LCP", "CLS", "INP"]) {
      expect(notice).toContain(metric);
    }
    expect(notice).toContain("نشانی شبکه");
  });
});

describe("splash source", () => {
  const source = read("../components/ui/boot-screen.tsx");

  it("has no invented percentage", () => {
    expect(source).not.toContain("aria-valuenow");
    expect(source).not.toMatch(/setProgress/);
  });

  it("can be dismissed without waiting", () => {
    expect(source).toContain('data-testid="boot-skip"');
    expect(source).toContain("Escape");
  });
});

// The header used to show a one-shot server probe as if it were live status.
// The brand bar now carries the brand only, and the key lives in the help menu.
describe("header source", () => {
  const header = read("../src/App.tsx");
  const help = read("../views/HelpView.tsx");

  it("does not render a server status in the header", () => {
    expect(header).not.toContain("engine-status");
    expect(header).not.toMatch(/سرور پاسخ می‌دهد/);
  });

  it("centers the brand bar", () => {
    expect(header).toContain("items-center justify-center");
  });

  it("offers the key entry from the help page", () => {
    expect(help).toContain("setKeyDialogOpen");
    expect(help).toContain("افزودن کلید سرور");
  });
});
