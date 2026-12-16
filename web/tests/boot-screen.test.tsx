import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BootScreen } from "@/components/ui/boot-screen";

/** jsdom never loads an image; this one reports load on the next microtask. */
class LoadedImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  decode = () => Promise.resolve();
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

async function settle() {
  await act(async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  });
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe("boot screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("Image", LoadedImage);
    const main = document.createElement("main");
    main.id = "main";
    main.tabIndex = -1;
    document.body.append(main);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.getElementById("main")?.remove();
  });

  it("names the real stage it reached and never shows a percentage or a step count", async () => {
    render(<BootScreen />);
    const bar = screen.getByRole("progressbar");
    expect(bar.getAttribute("aria-valuetext")).toBe("بارگذاری نشان‌ها");

    await settle();
    advance(400);
    await settle();

    // Three real events ran: both images decoded, both fonts settled, two frames painted.
    // The bar stays indeterminate: the app never measured a percentage worth showing.
    expect(bar.getAttribute("aria-valuenow")).toBeNull();
    expect(bar.getAttribute("aria-valuetext")).toBe("آماده");
    expect(screen.getByRole("status").textContent).toBe("آماده");

    const text = document.body.textContent ?? "";
    expect(text).not.toContain("٪");
    expect(text).not.toContain("گام");
    expect(text).toContain("Article Finder");
    expect(text).toContain("کارگاهی که به هر ادعا شاهد می‌خواهد");
  });

  it("holds the first visit for about five and a half seconds", async () => {
    render(<BootScreen />);
    await settle();
    advance(5_000);
    expect(screen.queryByTestId("boot-screen")).not.toBeNull();
    advance(900);
    expect(screen.queryByTestId("boot-screen")).toBeNull();
  });

  it("leaves sooner on a repeat visit in the same session", async () => {
    window.sessionStorage.setItem("article-finder-boot-seen", "1");
    render(<BootScreen />);
    expect(screen.getByTestId("boot-screen").getAttribute("data-visit")).toBe("repeat");
    await settle();
    advance(2_000);
    expect(screen.queryByTestId("boot-screen")).not.toBeNull();
    advance(1_000);
    expect(screen.queryByTestId("boot-screen")).toBeNull();
  });

  it("reports the exit, returns focus to the page, and leaves no layer behind", async () => {
    const onDismiss = vi.fn();
    render(<BootScreen onDismiss={onDismiss} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem("article-finder-boot-seen")).toBe("1");
    advance(500);
    expect(screen.queryByTestId("boot-screen")).toBeNull();
    expect(document.activeElement).toBe(document.getElementById("main"));
  });

  it("closes on a tap as well", async () => {
    render(<BootScreen />);
    fireEvent.pointerDown(screen.getByTestId("boot-screen"));
    advance(500);
    expect(screen.queryByTestId("boot-screen")).toBeNull();
  });

  it("leaves at once when the system asks for reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }));
    render(<BootScreen />);
    fireEvent.keyDown(window, { key: "Escape" });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.queryByTestId("boot-screen")).toBeNull();
  });
});
