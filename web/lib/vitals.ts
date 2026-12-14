/**
 * Field measurement for the three Core Web Vitals plus FCP and TTFB.
 *
 * Consent comes first: the beacon starts only after the reader allows it in the
 * footer notice, and the choice is kept in localStorage. The browser sends one
 * small JSON body when the page is hidden, and the API turns it into a single
 * log line. Nothing identifies the visit: no URL, no user agent, no session, no
 * client address.
 *
 * INP is approximated from the longest interaction group (valid while a visit
 * has fewer than 50 interactions) because the full 98th-percentile algorithm
 * needs a full interaction history.
 */
const CONSENT_KEY = "article-finder:vitals-consent";

const LIMITS = {
  LCP: 60000,
  CLS: 10,
  INP: 60000,
  FCP: 60000,
  TTFB: 60000,
} as const;

export type VitalName = keyof typeof LIMITS;
export type VitalSamples = Map<VitalName, number>;

export interface VitalsPayload {
  metrics: Array<{ name: VitalName; value: number }>;
}

/** Consent is off until the reader says yes; a storage failure also means no. */
export function vitalsConsent(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "yes";
  } catch {
    return false;
  }
}

export function setVitalsConsent(allowed: boolean): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, allowed ? "yes" : "no");
  } catch {
    // A blocked storage is not a page error; the in-memory path still works.
  }
}

/** Keep the last value per metric, drop anything unusable, round to 3 decimals. */
export function buildVitalsPayload(samples: VitalSamples): VitalsPayload {
  const metrics: VitalsPayload["metrics"] = [];
  for (const [name, value] of samples) {
    if (!Number.isFinite(value) || value < 0 || value > LIMITS[name]) continue;
    metrics.push({ name, value: Math.round(value * 1000) / 1000 });
  }
  return { metrics };
}

function observe(
  type: string,
  handler: (entry: PerformanceEntry & Record<string, number>) => void,
): PerformanceObserver | null {
  try {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        handler(entry as PerformanceEntry & Record<string, number>);
      }
    });
    observer.observe({ type, buffered: true } as PerformanceObserverInit);
    return observer;
  } catch {
    // An unsupported entry type must never break the page.
    return null;
  }
}

let started = false;
let observers: PerformanceObserver[] = [];
let detach: (() => void) | null = null;

/**
 * Start observing only when consent is present. Calling it again while it runs
 * does nothing; after `stopVitals()` a new consent can start a fresh window.
 */
export function startVitals(send: (payload: VitalsPayload) => void = postVitals): void {
  if (started || !vitalsConsent()) return;
  if (typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;
  started = true;

  const samples: VitalSamples = new Map();
  const interactions = new Map<number, number>();

  const navigation = performance.getEntriesByType("navigation")[0] as
    | (PerformanceNavigationTiming & { responseStart?: number })
    | undefined;
  if (navigation?.responseStart && navigation.responseStart > 0) {
    samples.set("TTFB", navigation.responseStart - (navigation.startTime || 0));
  }

  const observersFor = [
    observe("paint", (entry) => {
      if (entry.name === "first-contentful-paint") samples.set("FCP", entry.startTime);
    }),
    observe("largest-contentful-paint", (entry) => {
      samples.set("LCP", entry.startTime);
    }),
    observe("layout-shift", (entry) => {
      if (entry.hadRecentInput) return;
      samples.set("CLS", (samples.get("CLS") ?? 0) + entry.value);
    }),
    observe("event", (entry) => {
      const id = entry.interactionId;
      if (!id || !entry.duration) return;
      interactions.set(id, Math.max(interactions.get(id) ?? 0, entry.duration));
    }),
  ];
  observers = observersFor.filter((item): item is PerformanceObserver => item !== null);

  let sent = false;
  const flush = () => {
    if (sent) return;
    sent = true;
    if (!vitalsConsent()) return;
    if (interactions.size > 0) {
      samples.set("INP", Math.max(...interactions.values()));
    }
    const payload = buildVitalsPayload(samples);
    if (payload.metrics.length > 0) send(payload);
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") flush();
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", flush);
  detach = () => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", flush);
  };
}

/** Revoking consent stops the observers and drops anything not yet sent. */
export function stopVitals(): void {
  if (!started) return;
  started = false;
  for (const observer of observers) observer.disconnect();
  observers = [];
  detach?.();
  detach = null;
}

function postVitals(payload: VitalsPayload): void {
  const body = JSON.stringify({ action: "report_vitals", metrics: payload.metrics });
  try {
    void fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
      cache: "no-store",
    }).catch(() => undefined);
  } catch {
    // A blocked beacon is not a page error.
  }
}
