import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildVitalsPayload,
  setVitalsConsent,
  startVitals,
  stopVitals,
  type VitalName,
  type VitalSamples,
} from "@/lib/vitals";

interface FakeEntry {
  name?: string;
  startTime?: number;
  value?: number;
  duration?: number;
  interactionId?: number;
  hadRecentInput?: boolean;
}

class FakeObserver {
  static instances: FakeObserver[] = [];
  callback: (list: { getEntries: () => FakeEntry[] }) => void;
  type = "";

  constructor(callback: (list: { getEntries: () => FakeEntry[] }) => void) {
    this.callback = callback;
    FakeObserver.instances.push(this);
  }

  observe(options?: { type?: string }) {
    this.type = options?.type ?? "";
    if (this.type === "unsupported") throw new Error("unsupported entry type");
  }

  emit(entries: FakeEntry[]) {
    this.callback({ getEntries: () => entries });
  }

  disconnect() {
    const index = FakeObserver.instances.indexOf(this);
    if (index >= 0) FakeObserver.instances.splice(index, 1);
  }

  static forType(type: string): FakeObserver {
    const found = FakeObserver.instances.find((item) => item.type === type);
    if (!found) throw new Error(`no observer for ${type}`);
    return found;
  }
}

function hidePage() {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

function showPage() {
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
}

describe("web vitals payload", () => {
  it("keeps one value per metric and rounds it", () => {
    const samples: VitalSamples = new Map([
      ["LCP", 1834.4567],
      ["CLS", 0.0219],
    ]);
    expect(buildVitalsPayload(samples)).toEqual({
      metrics: [
        { name: "LCP", value: 1834.457 },
        { name: "CLS", value: 0.022 },
      ],
    });
  });

  it("keeps the last value when a metric fires twice", () => {
    const samples: VitalSamples = new Map();
    samples.set("LCP", 2400);
    samples.set("LCP", 1700);
    expect(buildVitalsPayload(samples).metrics).toEqual([{ name: "LCP", value: 1700 }]);
  });

  it("drops values that are negative, infinite or over the ceiling", () => {
    const samples = new Map<VitalName, number>([
      ["LCP", -1],
      ["FCP", Number.POSITIVE_INFINITY],
      ["TTFB", 90000],
      ["CLS", 0.05],
    ]);
    expect(buildVitalsPayload(samples).metrics).toEqual([{ name: "CLS", value: 0.05 }]);
  });

  it("returns an empty payload when nothing was measured", () => {
    expect(buildVitalsPayload(new Map()).metrics).toEqual([]);
  });
});

describe("startVitals", () => {
  beforeEach(() => {
    FakeObserver.instances = [];
    localStorage.clear();
    setVitalsConsent(true);
    vi.stubGlobal("PerformanceObserver", FakeObserver);
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { startTime: 12, responseStart: 240 },
    ] as unknown as PerformanceEntryList);
    showPage();
  });

  afterEach(() => {
    stopVitals();
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("collects every metric and sends one payload when the page hides", () => {
    const send = vi.fn();
    startVitals(send);

    FakeObserver.forType("paint").emit([{ name: "first-contentful-paint", startTime: 640 }]);
    FakeObserver.forType("largest-contentful-paint").emit([{ startTime: 1520 }]);
    FakeObserver.forType("layout-shift").emit([
      { value: 0.02, hadRecentInput: false },
      { value: 0.05, hadRecentInput: false },
    ]);
    FakeObserver.forType("event").emit([
      { interactionId: 7, duration: 120 },
      { interactionId: 7, duration: 180 },
      { interactionId: 8, duration: 90 },
      { interactionId: 8, duration: 60 },
    ]);

    hidePage();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toEqual({
      metrics: [
        { name: "TTFB", value: 228 },
        { name: "FCP", value: 640 },
        { name: "LCP", value: 1520 },
        { name: "CLS", value: 0.07 },
        { name: "INP", value: 180 },
      ],
    });
  });

  it("ignores layout shifts caused by recent input", () => {
    const send = vi.fn();
    startVitals(send);
    FakeObserver.forType("layout-shift").emit([
      { value: 0.4, hadRecentInput: true },
      { value: 0.01, hadRecentInput: false },
    ]);
    hidePage();
    expect(send.mock.calls[0][0].metrics).toEqual([
      { name: "TTFB", value: 228 },
      { name: "CLS", value: 0.01 },
    ]);
  });

  it("sends at most once even when the page hides twice", () => {
    const send = vi.fn();
    startVitals(send);
    FakeObserver.forType("largest-contentful-paint").emit([{ startTime: 900 }]);
    hidePage();
    hidePage();
    window.dispatchEvent(new Event("pagehide"));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("posts to the API through the default sender", () => {
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchSpy);
    startVitals();
    FakeObserver.forType("largest-contentful-paint").emit([{ startTime: 900 }]);
    hidePage();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("/api");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(init.body as string)).toEqual({
      action: "report_vitals",
      metrics: [
        { name: "TTFB", value: 228 },
        { name: "LCP", value: 900 },
      ],
    });
  });

  it("stays quiet when the observer cannot register an entry type", () => {
    const send = vi.fn();
    vi.stubGlobal(
      "PerformanceObserver",
      class {
        constructor() {}
        observe(options?: { type?: string }) {
          if (options?.type) throw new Error("unsupported");
        }
      },
    );
    expect(() => startVitals(send)).not.toThrow();
    hidePage();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].metrics).toEqual([{ name: "TTFB", value: 228 }]);
  });

  it("does nothing without a PerformanceObserver", () => {
    vi.stubGlobal("PerformanceObserver", undefined);
    const send = vi.fn();
    expect(() => startVitals(send)).not.toThrow();
    hidePage();
    expect(send).not.toHaveBeenCalled();
  });

  it("sends nothing when the visit measured no metric", () => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([] as unknown as PerformanceEntryList);
    const send = vi.fn();
    startVitals(send);
    hidePage();
    expect(send).not.toHaveBeenCalled();
  });

  it("does not observe or send before the reader allows it", () => {
    setVitalsConsent(false);
    const send = vi.fn();
    startVitals(send);
    expect(FakeObserver.instances).toHaveLength(0);
    hidePage();
    expect(send).not.toHaveBeenCalled();
  });

  it("drops a pending reading when consent is revoked", () => {
    const send = vi.fn();
    startVitals(send);
    FakeObserver.forType("largest-contentful-paint").emit([{ startTime: 900 }]);
    setVitalsConsent(false);
    stopVitals();
    hidePage();
    expect(send).not.toHaveBeenCalled();
  });
});
