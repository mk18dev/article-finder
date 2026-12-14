import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { VitalsNotice } from "@/components/vitals-notice";
import { setVitalsConsent } from "@/lib/vitals";

// The page sends a timing beacon on hide, but only after the reader allows it
// here. The disclosure has to live where a reader can see it, not only in the
// README, and it has to name what is not collected as plainly as what is.
describe("VitalsNotice", () => {
  beforeEach(() => {
    localStorage.clear();
    setVitalsConsent(false);
  });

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

  it("starts off and records an allow", () => {
    render(<VitalsNotice />);
    expect(screen.getByRole("button", { name: "اجازه می‌دهم" })).toBeTruthy();
    expect(localStorage.getItem("article-finder:vitals-consent")).toBe("no");

    fireEvent.click(screen.getByRole("button", { name: "اجازه می‌دهم" }));
    expect(localStorage.getItem("article-finder:vitals-consent")).toBe("yes");
    expect(screen.getByRole("button", { name: "لغو اجازهٔ سنجه‌ها" })).toBeTruthy();
  });

  it("revokes an earlier allow", () => {
    setVitalsConsent(true);
    render(<VitalsNotice />);
    fireEvent.click(screen.getByRole("button", { name: "لغو اجازهٔ سنجه‌ها" }));
    expect(localStorage.getItem("article-finder:vitals-consent")).toBe("no");
    expect(screen.getByRole("button", { name: "اجازه می‌دهم" })).toBeTruthy();
  });
});
