import { describe, expect, it } from "vitest";
import { GATES, GATE_BY_KEY } from "@/lib/gates";
import { DECK, DECK_PHASES, deckForGate } from "@/lib/deck";

// These are the numbers the UI and the README repeat. If a step or a gate is
// added, this test fails before a stale «۱۱» or «۵۳» reaches the page.
describe("course data invariants", () => {
  it("has eleven gates with unique keys", () => {
    expect(GATES).toHaveLength(11);
    const keys = GATES.map((gate) => gate.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("indexes every gate by key", () => {
    expect(Object.keys(GATE_BY_KEY).sort()).toEqual(GATES.map((gate) => gate.key).sort());
  });

  it("keeps 60 deck pages, 53 of them numbered steps", () => {
    expect(DECK).toHaveLength(60);
    expect(DECK.filter((step) => step.step !== null)).toHaveLength(53);
  });

  it("references only real gates from deck steps", () => {
    for (const step of DECK) {
      for (const key of step.gates) {
        expect(GATE_BY_KEY, `step ${step.page} points at unknown gate ${key}`).toHaveProperty(key);
      }
    }
  });

  it("groups the deck into non-empty phases", () => {
    expect(DECK_PHASES.length).toBeGreaterThan(1);
    for (const phase of DECK_PHASES) {
      expect(DECK.some((step) => step.phase === phase)).toBe(true);
    }
    expect(typeof deckForGate).toBe("function");
  });
});
