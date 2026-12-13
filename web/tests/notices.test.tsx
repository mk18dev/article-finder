import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VitalsNotice } from "@/components/vitals-notice";

// The page sends a timing beacon on hide. The disclosure has to live where a
// reader can see it, not only in the README, and it has to name what is not
// collected as plainly as what is.
describe("VitalsNotice", () => {
  it("names the measured metrics", () => {
    render(<VitalsNotice />);
    const text = screen.getByTestId("vitals-notice").textContent ?? "";
    for (const metric of ["TTFB", "FCP", "LCP", "CLS", "INP"]) {
      expect(text).toContain(metric);
    }
  });

  it("states what is not stored", () => {
    render(<VitalsNotice />);
    const text = screen.getByTestId("vitals-notice").textContent ?? "";
    expect(text).toContain("نشانی صفحه");
    expect(text).toContain("مرورگر");
    expect(text).toContain("نشانی شبکه");
  });
});
