import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "@/components/error-boundary";

function Bomb({ explode }: { explode: boolean }) {
  if (explode) throw new Error("boom");
  return <p>سالم</p>;
}

describe("error boundary", () => {
  it("keeps the page and shows a Persian fallback", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Bomb explode />
      </ErrorBoundary>,
    );
    expect(screen.getByTestId("error-boundary")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "این بخش باز نشد" })).toBeTruthy();
    expect(screen.getByText("boom")).toBeTruthy();
    expect(screen.getByRole("button", { name: "تلاش دوباره" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "نو کردن صفحه" })).toBeTruthy();
  });

  it("recovers when the broken part renders again", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { rerender } = render(
      <ErrorBoundary>
        <Bomb explode />
      </ErrorBoundary>,
    );
    rerender(
      <ErrorBoundary>
        <Bomb explode={false} />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    expect(screen.getByText("سالم")).toBeTruthy();
    expect(screen.queryByTestId("error-boundary")).toBeNull();
  });

  it("clears a caught error when the route changes", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { rerender } = render(
      <ErrorBoundary resetKey="home">
        <Bomb explode />
      </ErrorBoundary>,
    );
    expect(screen.getByTestId("error-boundary")).toBeTruthy();
    rerender(
      <ErrorBoundary resetKey="deck">
        <Bomb explode={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByText("سالم")).toBeTruthy();
  });
});
