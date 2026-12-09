import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BootScreen } from "@/components/ui/boot-screen";

describe("boot screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("names the stage it is on and never shows a percentage or a step count", () => {
    const { container } = render(<BootScreen />);
    const label = screen.getByTestId("boot-stage").textContent ?? "";
    expect(["بارگذاری نشان‌ها", "آماده‌سازی فونت", "آماده‌سازی کارگاه", "آماده"]).toContain(label);
    expect(container.textContent).not.toContain("گام");
    expect(container.textContent).not.toContain("رد کردن");
    expect(container.textContent).not.toContain("٪");
    const skip = screen.getByTestId("boot-skip");
    expect(skip.getAttribute("aria-label")).toBe("رد کردن");
    const bar = screen.getByRole("progressbar");
    // Indeterminate: no aria-valuenow the app did not measure.
    expect(bar.getAttribute("aria-valuenow")).toBeNull();
    expect(bar.getAttribute("aria-valuetext")).toBeTruthy();
  });

  it("holds the first visit for six seconds", async () => {
    const { container } = render(<BootScreen />);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(container.querySelector(".boot-screen")).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1_400);
    });
    expect(container.querySelector(".boot-screen")).toBeNull();
  });

  it("closes at once when the skip button is pressed", async () => {
    const { container } = render(<BootScreen />);
    fireEvent.click(screen.getByTestId("boot-skip"));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(container.querySelector(".boot-screen")).toBeNull();
    expect(window.sessionStorage.getItem("article-finder-boot-seen")).toBe("1");
  });

  it("closes on Escape too", async () => {
    const { container } = render(<BootScreen />);
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(container.querySelector(".boot-screen")).toBeNull();
  });
});
