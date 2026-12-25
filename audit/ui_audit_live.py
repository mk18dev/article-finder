"""Rendered check of the workshop UI in Chromium, Firefox and WebKit.

It drives the real build (web/dist) through every screen with three papers open
at once, then measures what a reader can actually see: sideways scroll at phone
widths, the rendered contrast of the outcome marks, their shape without hue, the
gate explanation, the timing disclosure and the console.

    PORT=8018 ARTICLE_FINDER_PUBLIC_MODE=1 python -m scripts.serve
    python audit/ui_audit_live.py https://mk18-article-finder.vercel.app           # all engines
    python audit/ui_audit_live.py https://mk18-article-finder.vercel.app webkit    # one engine

The page, its assets and its bundle come from the given host; API calls are
answered by fixtures so the render is measured without depending on Crossref.
JSON reports and screenshots are written to `audit/out/`.
"""

import json
import statistics
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8018"
ENGINES = [sys.argv[2]] if len(sys.argv) > 2 else ["chromium", "firefox", "webkit"]
OUT_DIR = Path(__file__).resolve().parent / "out"
OUT_DIR.mkdir(exist_ok=True)
PHONE = (320, 360, 390)
DESKTOP = 1360

CANDIDATES = [
    {
        "doi": f"10.1000/{name}",
        "title": f"Source {name}: a journal article",
        "authors": ["A. Researcher"],
        "year": 2025,
        "type": "journal-article",
        "publisher": "Journal of Tests",
        "venue": "Journal of Tests",
        "issns": ["1234-5678"],
        "isbns": [],
        "volume": "12",
        "issue": "3",
        "url": f"https://example.org/{name}",
        "search_evidence": {
            "query": "Survey + hybrid recommender systems",
            "doi": f"10.1000/{name}",
            "url": f"https://api.crossref.org/works/10.1000/{name}",
            "searched_at": "2026-12-13T05:00:00Z",
        },
    }
    for name in ("a", "b", "c", "d")
]

FULL = {f"S{i}": True for i in range(12)}
VERDICTS = {
    # pending: the six gates that need a URL, a locator and a note
    "pending": dict(FULL, S1=None, S2=None, S5=None, S7=None, S8=None, S10=None),
    "rejected": dict(FULL, S4=False, S6=False),
    "approved": dict(FULL),
}


def verify_body(kind):
    steps = VERDICTS[kind]
    verdict = kind
    return {
        "ok": True,
        "mode": "sources",
        "version": "1.1.3",
        "language": "fa",
        "summary": {
            "approved": 1 if verdict == "approved" else 0,
            "pending": 1 if verdict == "pending" else 0,
            "rejected": 1 if verdict == "rejected" else 0,
            "errors": 0,
        },
        "results": [
            {
                "article": {
                    "title": f"Fixture source ({kind})",
                    "doi": "10.1000/a",
                    "tier": "B",
                    "tier_reason": "fixture",
                    "integrity_status": "clear",
                },
                "steps": steps,
                "verdict": verdict,
                "verified_steps": sum(1 for value in steps.values() if value is True),
                "total_steps": 11,
            }
        ],
        "table_markdown": "| DOI | verdict |",
        "disclaimer": "این یک اجرای آزمایشی است.",
        "errors": [],
    }


def relative_luminance(rgb):
    def channel(value):
        value = value / 255
        return value / 12.92 if value <= 0.03928 else ((value + 0.055) / 1.055) ** 2.4

    red, green, blue = (channel(part) for part in rgb)
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def contrast(rgb_a, rgb_b):
    high, low = sorted((relative_luminance(rgb_a), relative_luminance(rgb_b)), reverse=True)
    return round((high + 0.05) / (low + 0.05), 2)


def measure_mark(shot_path, box, scale):
    """Darkest stroke pixel against the flat background just above the icon."""
    image = Image.open(shot_path).convert("RGB")
    left, top, width, height = (int(round(value * scale)) for value in box)
    icon = image.crop((left, top, left + width, top + max(1, height)))
    background = image.crop((left, max(0, top - 6 * scale), left + width, max(1, top - 2 * scale)))
    icon_pixels = list(icon.getdata())
    background_pixels = list(background.getdata())
    if not icon_pixels or not background_pixels:
        return None
    background_rgb = tuple(int(statistics.median(channel)) for channel in zip(*background_pixels))
    background_luminance = relative_luminance(background_rgb)
    stroke = max(icon_pixels, key=lambda pixel: abs(relative_luminance(pixel) - background_luminance))
    return {
        "stroke": list(stroke),
        "background": list(background_rgb),
        "ratio": contrast(stroke, background_rgb),
    }


def run_engine(engine):
    report = {"base": BASE, "engine": engine, "screens": {}, "marks": [], "contrast": [], "errors": []}
    with sync_playwright() as playwright:
        browser = getattr(playwright, engine).launch()
        page = browser.new_page(
            viewport={"width": DESKTOP, "height": 950},
            device_scale_factor=2,
            ignore_https_errors=True,
        )
        page.on("pageerror", lambda error: report["errors"].append(str(error)[:160]))
        page.on(
            "console",
            lambda message: report["errors"].append(f"{message.type}: {message.text[:160]}")
            if message.type == "error"
            else None,
        )

        kinds = iter(["pending", "rejected", "approved"])

        def handle(route):
            request = route.request
            if request.method == "GET":
                route.fulfill(
                    json={"ok": True, "version": "1.1.3", "auth_mode": "public", "auth_configured": False}
                )
                return
            body = json.loads(request.post_data or "{}")
            action = body.get("action")
            if action == "discover_sources":
                route.fulfill(
                    json={
                        "ok": True,
                        "mode": "discovery",
                        "version": "1.1.3",
                        "language": "fa",
                        "keyword": "Survey + hybrid recommender systems",
                        "candidates": CANDIDATES,
                    }
                )
            elif action == "verify_sources":
                route.fulfill(json=verify_body(next(kinds, "approved")))
            else:
                route.fulfill(json={"ok": True})

        page.route("**/api*", handle)

        def scan(label):
            for width in (*PHONE, DESKTOP):
                page.set_viewport_size({"width": width, "height": 950})
                page.wait_for_timeout(260)
                state = page.evaluate(
                    """() => ({
                      scroll: document.documentElement.scrollWidth,
                      client: document.documentElement.clientWidth,
                    })"""
                )
                state["overflow"] = state["scroll"] - state["client"]
                report["screens"].setdefault(label, {})[str(width)] = state
            page.set_viewport_size({"width": DESKTOP, "height": 950})
            page.wait_for_timeout(200)

        def open_paper():
            page.get_by_test_id("topic").fill("hybrid recommender systems")
            page.get_by_test_id("area").fill("data science")
            page.get_by_test_id("subject").fill("hybrid recommender systems")
            page.get_by_test_id("discover").click()
            page.wait_for_timeout(500)
            page.get_by_test_id("add-selected").click()
            page.wait_for_timeout(250)
            page.get_by_test_id("reviewer").fill("reviewer-1")
            page.get_by_test_id("verify-gates").click()
            page.wait_for_timeout(700)

        page.goto(BASE, wait_until="load", timeout=90000)
        page.wait_for_timeout(7000)
        page.evaluate("() => sessionStorage.setItem('article-finder-boot-seen', '1')")
        page.reload(wait_until="load")
        page.wait_for_timeout(2000)

        scan("home")
        page.get_by_role("button", name="شروع کارگاه").first.click()
        page.wait_for_timeout(500)
        scan("research")
        open_paper()
        for _ in range(2):
            page.get_by_test_id("session-new").click()
            page.wait_for_timeout(300)
            open_paper()

        tabs = page.get_by_test_id("session-tab")
        report["tabs"] = [tabs.nth(index).inner_text().replace("\n", " ").strip() for index in range(tabs.count())]
        report["marks"] = page.evaluate(
            """() => [...document.querySelectorAll('[data-testid="session-tab"]')].map((tab) => {
                 const svg = tab.querySelector('svg:not(.animate-spin)');
                 return {
                   shape: svg ? svg.innerHTML.length : 0,
                   label: tab.querySelector('.sr-only')?.textContent?.trim() ?? '',
                 };
               })"""
        )
        report["distinct_shapes"] = len({mark["shape"] for mark in report["marks"]}) == len(report["marks"])

        scan("results")
        strip_path = OUT_DIR / f"ui-live-strip-colour-{engine}.png"
        page.locator('[aria-label="پژوهش‌های باز"]').screenshot(path=str(strip_path))
        boxes = page.evaluate(
            """() => {
                 const strip = document.querySelector('[aria-label="پژوهش‌های باز"]').getBoundingClientRect();
                 return [...document.querySelectorAll('[data-testid="session-tab"] svg:not(.animate-spin)')]
                   .map((svg) => {
                     const box = svg.getBoundingClientRect();
                     return { x: box.left - strip.left, y: box.top - strip.top, w: box.width, h: box.height };
                   });
               }"""
        )
        report["contrast"] = [
            measure_mark(strip_path, (box["x"], box["y"], box["w"], box["h"]), 2) for box in boxes
        ]

        page.add_style_tag(content='[aria-label="پژوهش‌های باز"] { filter: grayscale(1) !important; }')
        page.wait_for_timeout(200)
        page.locator('[aria-label="پژوهش‌های باز"]').screenshot(path=str(OUT_DIR / f"ui-live-strip-grey-{engine}.png"))

        # Six gates still lack evidence on the first paper; the card must say which.
        tabs.nth(0).click()
        page.wait_for_timeout(400)
        reasons = page.get_by_test_id("gate-reasons")
        report["open_gates"] = reasons.first.inner_text().replace("\n", " ") if reasons.count() else None

        # The gate editor is the screen a stuck reader opens; measure it too.
        page.get_by_role("button", name="اصلاح شاهدها").first.click()
        page.wait_for_timeout(400)
        scan("gates")

        page.set_viewport_size({"width": 320, "height": 950})
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_DIR / f"ui-live-{engine}-320.png"))
        page.set_viewport_size({"width": DESKTOP, "height": 950})
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT_DIR / f"ui-live-{engine}-1360.png"))

        notice = page.get_by_test_id("vitals-notice")
        report["vitals_notice"] = notice.first.inner_text().replace("\n", " ") if notice.count() else None
        report["errors"] = [entry for entry in report["errors"] if "422" not in entry][:6]
        browser.close()

    report["overflow_ok"] = all(
        state["overflow"] <= 0 for screens in report["screens"].values() for state in screens.values()
    )
    report["contrast_ok"] = bool(report["contrast"]) and all(
        item and item["ratio"] >= 3 for item in report["contrast"]
    )
    return report


reports = [run_engine(engine) for engine in ENGINES]
OUT = OUT_DIR / (f"ui-audit-live-{ENGINES[0]}-2026-12-14.json" if len(ENGINES) == 1 else "ui-audit-live-2026-12-14.json")
OUT.write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(reports, ensure_ascii=False, indent=2))
