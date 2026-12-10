import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SymmetricWave } from "@/components/ui/symmetric-wave";

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

describe("symmetric wave", () => {
  it("draws nine bars and never leaks into the accessibility tree", () => {
    render(<SymmetricWave />);
    const wave = screen.getByTestId("boot-wave");
    expect(wave.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getAllByTestId("boot-wave-bar")).toHaveLength(9);
  });

  it("animates with CSS only, so no animation runtime ships with the splash", () => {
    expect(read("../components/ui/symmetric-wave.tsx")).not.toContain("framer-motion");
    expect(read("../package.json")).not.toContain("framer-motion");
    render(<SymmetricWave duration={0.8} />);
    const wave = screen.getByTestId("boot-wave");
    expect(wave.style.getPropertyValue("--boot-wave-duration")).toBe("0.8s");
    const first = screen.getAllByTestId("boot-wave-bar")[0];
    expect(first.className).toContain("boot-wave-bar");
    // The resting silhouette is encoded as a scale, not a height, so the loop
    // never triggers layout.
    expect(first.style.getPropertyValue("--boot-wave-rest")).toBe("0.3333333333333333");
  });

  it("can be frozen for reduced motion", () => {
    render(<SymmetricWave still />);
    for (const bar of screen.getAllByTestId("boot-wave-bar")) {
      expect(bar.className).toContain("boot-wave-bar--still");
    }
  });

  it("keeps the tallest bar at full scale in the resting profile", () => {
    render(<SymmetricWave still />);
    const bars = screen.getAllByTestId("boot-wave-bar");
    expect(bars[4].style.getPropertyValue("--boot-wave-rest")).toBe("1");
  });
});
