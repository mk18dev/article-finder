import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";

function Probe() {
  const { state, sessions, openSession, setForm, selectSession, setStep } = useWorkspace();
  return (
    <div>
      <p data-testid="active-topic">{state.form.topic}</p>
      <p data-testid="active-step">{state.step}</p>
      <p data-testid="session-count">{sessions.length}</p>
      <button type="button" onClick={() => setForm({ topic: "paper-a" })}>
        نوشتن A
      </button>
      <button type="button" onClick={() => setForm({ topic: "paper-b" })}>
        نوشتن B
      </button>
      <button type="button" onClick={() => setStep(2)}>
        گام ۳
      </button>
      <button type="button" onClick={openSession}>
        پژوهش تازه
      </button>
      {sessions.map((session) => (
        <button key={session.id} type="button" onClick={() => selectSession(session.id)}>
          رفتن به {session.title}
        </button>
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

describe("workspace sessions", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, version: "1.1.2", auth_mode: "public", auth_configured: false }),
      })),
    );
  });

  it("keeps two papers in separate state", async () => {
    renderWorkspace();
    await waitFor(() => expect(screen.getByTestId("session-count").textContent).toBe("1"));

    fireEvent.click(screen.getByText("نوشتن A"));
    expect(screen.getByTestId("active-topic").textContent).toBe("paper-a");

    fireEvent.click(screen.getByText("پژوهش تازه"));
    expect(screen.getByTestId("session-count").textContent).toBe("2");
    // The new paper opens empty instead of inheriting the first one's form.
    expect(screen.getByTestId("active-topic").textContent).toBe("");

    fireEvent.click(screen.getByText("نوشتن B"));
    fireEvent.click(screen.getByText("گام ۳"));
    expect(screen.getByTestId("active-step").textContent).toBe("2");

    // Back to paper A: its form and its step are exactly as it left them.
    fireEvent.click(screen.getByText("رفتن به paper-a"));
    expect(screen.getByTestId("active-topic").textContent).toBe("paper-a");
    expect(screen.getByTestId("active-step").textContent).toBe("0");

    // And B is still waiting where it was put.
    fireEvent.click(screen.getByText("رفتن به paper-b"));
    expect(screen.getByTestId("active-topic").textContent).toBe("paper-b");
    expect(screen.getByTestId("active-step").textContent).toBe("2");
  });

  it("keeps working when the health probe fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network down");
      }),
    );
    renderWorkspace();
    await waitFor(() => expect(screen.getByTestId("session-count").textContent).toBe("1"));
    fireEvent.click(screen.getByText("نوشتن A"));
    expect(screen.getByTestId("active-topic").textContent).toBe("paper-a");
  });
});
