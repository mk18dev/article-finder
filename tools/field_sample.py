#!/usr/bin/env python3
"""Visit the deployed dashboard and measure it the way a visitor's browser does.

Two things happen per visit:

1. the dashboard measures itself and sends one bounded record on `pagehide`
   (that is the product's own pipeline), and
2. this script observes the same page from the outside: LCP, CLS and FCP from
   PerformanceObserver and paint entries, TTFB from the navigation timing.

The second part is what makes the result usable from a CI runner without a
collector: it prints one JSON line per visit in the shape
`scripts/vitals_summary.py` already reads.

    python tools/field_sample.py --url https://example.vercel.app --visits 5
"""
from __future__ import annotations

import argparse
import json
import time

from playwright.sync_api import sync_playwright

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


def main() -> int:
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
                print(json.dumps({"event": "field_probe", "visit": index, "metrics": metrics}), flush=True)
                context.close()
        finally:
            browser.close()
    print(json.dumps({"event": "field_probe", "finished_at": int(time.time())}), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
