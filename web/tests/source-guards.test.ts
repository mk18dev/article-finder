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
    expect(source).toContain("const TOTAL_GATES = GATES.length");
    expect(source).not.toMatch(/max=\{11\}/);
    expect(source).not.toMatch(/\|\|\s*11\b/);
  });

  it("gives each verification button its own test id", () => {
    expect(source).toContain('data-testid="verify-gates"');
    expect(source).toContain('data-testid="verify-summary"');
    expect(source.match(/data-testid="verify"/g)).toBeNull();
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
