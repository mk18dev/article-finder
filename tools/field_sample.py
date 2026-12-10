#!/usr/bin/env python3
"""Visit the deployed dashboard so its own vitals pipeline produces records.

The dashboard measures itself and sends one bounded record on `pagehide`; this
script only opens pages, so the numbers come from the shipping code path, not
from a probe that re-implements it. Run it from a machine or a CI runner whose
network differs from the one you want to compare against, then read the
collector with `scripts/vitals_pull.py`.

    python tools/field_sample.py --url https://example.vercel.app --visits 3

Nothing is stored locally: the records land in the configured sink.
"""
from __future__ import annotations

import argparse
import time

from playwright.sync_api import sync_playwright

MOBILE = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--visits", type=int, default=3)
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
                page.goto(args.url, wait_until="load", timeout=60000)
                page.wait_for_timeout(int(args.settle * 1000))
                page.evaluate("() => window.dispatchEvent(new Event('pagehide'))")
                page.wait_for_timeout(600)
                print(f"visit {index}/{args.visits} done at {int(time.time())}", flush=True)
                context.close()
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
