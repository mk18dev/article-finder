#!/usr/bin/env python3
"""Visit the deployed dashboard and measure it the way a visitor's browser does.

Two things happen per visit:

1. the dashboard measures itself and sends one bounded record on `pagehide`
   (that is the product's own pipeline), and
2. this script observes the same page from the outside: LCP, CLS and FCP from
   PerformanceObserver and paint entries, TTFB from the navigation timing.

The second part is what makes the result usable from a CI runner without a
collector: each visit prints one `web_vitals` line, the same shape
`scripts/vitals_summary.py` already reads, so the runner number and the
collector number are compared with one tool.

    python -m scripts.field_sample --url https://example.vercel.app --visits 5
"""
from __future__ import annotations

import argparse
import json
import time
from typing import Any

MOBILE = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"

OBSERVER = """
window.__field = { lcp: 0, cls: 0 };
try {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.__field.lcp = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) window.__field.cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
} catch (error) {
  window.__field.error = String(error);
}
"""

COLLECT = """
() => {
  const nav = performance.getEntriesByType("navigation")[0] || {};
  const paint = performance.getEntriesByType("paint") || [];
  const fcp = (paint.find((entry) => entry.name === "first-contentful-paint") || {}).startTime || 0;
  const field = window.__field || {};
  return {
    LCP: Math.round(field.lcp || 0),
    CLS: Math.round((field.cls || 0) * 1000) / 1000,
    FCP: Math.round(fcp),
    TTFB: Math.round(nav.responseStart || 0),
  };
}
"""


def record(visit: int, metrics: dict[str, Any], source: str = "runner_probe") -> str:
    """One line in the shape `scripts/vitals_summary.py` parses.

    The shape is shared on purpose: a runner sample and a collector record must
    go through the same percentile code, or the two numbers silently disagree.
    """
    return json.dumps(
        {"event": "web_vitals", "source": source, "visit": visit, "metrics": metrics},
        sort_keys=True,
    )


def main() -> int:
    # Imported here so the module (and its tests) load without the browser stack.
    from playwright.sync_api import sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--visits", type=int, default=5)
    parser.add_argument("--settle", type=float, default=6.5)
    args = parser.parse_args()

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            for index in range(1, args.visits + 1):
                context = browser.new_context(
                    viewport={"width": 390, "height": 844},
                    device_scale_factor=2,
                    user_agent=MOBILE,
                )
                page = context.new_page()
                page.add_init_script(OBSERVER)
                page.goto(args.url, wait_until="load", timeout=60000)
                page.wait_for_timeout(int(args.settle * 1000))
                metrics = page.evaluate(COLLECT)
                # Let the dashboard send its own record before the page dies.
                page.evaluate("() => window.dispatchEvent(new Event('pagehide'))")
                page.wait_for_timeout(600)
                print(record(index, metrics), flush=True)
                context.close()
        finally:
            browser.close()
    print(json.dumps({"event": "field_probe", "finished_at": int(time.time())}), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
