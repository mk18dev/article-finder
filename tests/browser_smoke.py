#!/usr/bin/env python3
"""Browser E2E for the React dashboard: flows, a11y and performance budgets."""
from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE_URL = os.environ.get("ARTICLE_FINDER_BASE_URL", "http://127.0.0.1:8000")
REPO_ROOT = Path(__file__).resolve().parents[1]
INJECTED_TITLE = '<img src=x onerror=alert(1)> Evidence Record'
API_KEY = "browser-e2e-key"
RESPONSIVE_WIDTHS = ((360, 740), (390, 844), (768, 1024), (1440, 900))
AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

# A two-page PDF built by hand: no fonts to fetch, stable bytes, and a second
# page that exposes any width feedback loop between the canvas and its frame.
TWO_PAGE_PDF = (
    "JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoK"
    "PDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUiA2IDAgUl0gL0NvdW50IDIgPj4KZW5kb2JqCjMgMCBvYmoKPDwg"
    "L1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvUmVzb3VyY2VzIDw8IC9G"
    "b250IDw8IC9GMSA1IDAgUiA+PiA+PiAvQ29udGVudHMgNCAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0"
    "aCA0NCA+PgpzdHJlYW0KQlQgL0YxIDI0IFRmIDcyIDc2MCBUZCAoUGFnZSBPbmUpIFRqIEVUCmVuZHN0cmVhbQpl"
    "bmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2Eg"
    "Pj4KZW5kb2JqCjYgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUg"
    "ODQyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA1IDAgUiA+PiA+PiAvQ29udGVudHMgNyAwIFIgPj4KZW5k"
    "b2JqCjcgMCBvYmoKPDwgL0xlbmd0aCA0NCA+PgpzdHJlYW0KQlQgL0YxIDI0IFRmIDcyIDc2MCBUZCAoUGFnZSBU"
    "d28pIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDgKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5"
    "IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDEyMSAwMDAwMCBuIAowMDAwMDAwMjQ3IDAwMDAw"
    "IG4gCjAwMDAwMDAzMzYgMDAwMDAgbiAKMDAwMDAwMDQwNiAwMDAwMCBuIAowMDAwMDAwNTMyIDAwMDAwIG4gCnRy"
    "YWlsZXIKPDwgL1NpemUgOCAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNjIxCiUlRU9GCg=="
)


def assert_header_brand(page, label: str) -> None:
    # The bar carries the brand only: no server status, no key control, and the
    # emblem plus wordmark sit on the horizontal center of the viewport.
    if page.locator('[data-testid="engine-status"]').count() != 0:
        raise AssertionError(f"the header still shows a server status at {label}")
    brand = page.locator('header a[aria-label="Article Finder، خانه"]').bounding_box()
    # clientWidth, not innerWidth: a visible scrollbar shrinks the layout box,
    # and innerWidth would make a centered brand look off-center.
    viewport = page.evaluate("() => document.documentElement.clientWidth")
    if brand is None:
        raise AssertionError(f"the header brand could not be measured at {label}")
    center = brand["x"] + brand["width"] / 2
    if abs(center - viewport / 2) > 4:
        raise AssertionError(
            f"the header brand is off-center at {label}: {center} vs {viewport / 2}"
        )


def assert_no_horizontal_overflow(page, label: str) -> None:
    # Let fonts and entry animations settle before measuring the scroll width.
    page.evaluate(
        "async () => { await document.fonts.ready; await new Promise((resolve) => "
        "requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))); }"
    )
    dimensions = page.evaluate(
        "() => ({scroll: document.documentElement.scrollWidth, "
        "client: document.documentElement.clientWidth, "
        "body: document.body.scrollWidth})"
    )
    if dimensions["scroll"] > dimensions["client"]:
        raise AssertionError(f"horizontal overflow at {label}: {dimensions}")


def run_axe(page, label: str) -> None:
    # Entry animations fade text in from opacity 0; let them settle so contrast
    # is measured on the final colours instead of a mid-animation blend.
    page.evaluate(
        """async () => {
            const running = document.getAnimations().filter(
                (animation) => animation.playState === "running"
            );
            await Promise.race([
                Promise.all(running.map((animation) => animation.finished.catch(() => {}))),
                new Promise((resolve) => setTimeout(resolve, 1500)),
            ]);
        }"""
    )
    violations = page.evaluate(
        """async (tags) => {
            const result = await window.axe.run(document, {
                runOnly: { type: "tag", values: tags }
            });
            return result.violations.map(item => ({
                id: item.id,
                impact: item.impact,
                help: item.help,
                nodes: item.nodes.map(node => ({
                    target: node.target,
                    summary: node.failureSummary
                }))
            }));
        }""",
        AXE_TAGS,
    )
    if violations:
        raise AssertionError(
            f"WCAG 2.2 AA violations on {label}: "
            + json.dumps(violations, ensure_ascii=False)
        )


def assert_no_empty_controls(page, label: str) -> None:
    """No visible control may render with zero text: an icon-only circle reads as a blank button."""
    empties = page.evaluate(
        """() => Array.from(document.querySelectorAll('main button, main a[href]'))
            .filter((el) => {
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) return false;
                return !(el.textContent || '').trim();
            })
            .map((el) => el.getAttribute('aria-label') || String(el.className))
            .slice(0, 5)"""
    )
    if empties:
        raise AssertionError(f"{label}: controls without text: {empties}")


def assert_min_target_size(page, label: str) -> None:
    """Every interactive control must offer at least a 44x44 hit area."""
    small = page.evaluate(
        """() => Array.from(
            document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')
        )
            .filter((el) => {
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) return false;
                if (rect.width <= 1 && rect.height <= 1) return false; // sr-only lint
                return Math.min(rect.width, rect.height) < 43.5;
            })
            .map((el) => ({
                tag: el.tagName,
                w: Math.round(el.getBoundingClientRect().width),
                h: Math.round(el.getBoundingClientRect().height),
                name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 32)
            }))
            .slice(0, 6)"""
    )
    if small:
        raise AssertionError(f"{label}: controls under 44px: {small}")


def assert_no_legacy_copy(page, label: str) -> None:
    text = page.locator("body").inner_text()
    for phrase in ("جزوه", "بر اساس جزوه", "طبق جزوه"):
        if phrase in text:
            raise AssertionError(f"legacy copy {phrase!r} is still visible on {label}")


def assert_motion_is_alive(page, label: str) -> None:
    if page.locator(".page-enter").count() != 1:
        raise AssertionError(f"missing route transition wrapper on {label}")
    page.evaluate("() => window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(700)
    visible = page.locator(".reveal-scroll.is-visible").count()
    if visible == 0:
        raise AssertionError(f"scroll reveal never became visible on {label}")
    page.evaluate("() => window.scrollTo(0, 0)")


TEXT_SPACING_CSS = """
* {
  line-height: 1.5 !important;
  letter-spacing: 0.12em !important;
  word-spacing: 0.16em !important;
}
p { margin-bottom: 2em !important; }
"""


def assert_reflow_at_narrow_width(page, label: str) -> None:
    """WCAG 1.4.10: 1280x1024 at 200% zoom is a 640x512 CSS viewport, and the
    320px column must still read in one direction without sideways scrolling."""
    for width, height in ((640, 512), (320, 640)):
        page.set_viewport_size({"width": width, "height": height})
        assert_no_horizontal_overflow(page, f"{label} reflow {width}x{height}")


def assert_text_spacing_survives(page, label: str) -> None:
    """WCAG 1.4.12: user spacing overrides must not clip or cover content."""
    page.add_style_tag(content=TEXT_SPACING_CSS)
    page.wait_for_timeout(150)
    assert_no_horizontal_overflow(page, f"{label} text spacing")
    clipped = page.evaluate(
        """() => Array.from(document.querySelectorAll('main *'))
            .filter((el) => {
                const own = Array.from(el.childNodes).some(
                    (node) => node.nodeType === 1 || (node.nodeType === 3 && node.textContent.trim())
                );
                if (!own) return false;
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) return false;
                const style = getComputedStyle(el);
                const clips = style.overflowY === 'hidden' || style.overflowY === 'clip';
                return clips && el.scrollHeight > el.clientHeight + 2;
            })
            .map((el) => (el.getAttribute('data-testid') || el.tagName).slice(0, 24))
            .slice(0, 5)"""
    )
    if clipped:
        raise AssertionError(f"{label}: text clipped when spacing grows: {clipped}")


def assert_keyboard_route_change(page, label: str) -> None:
    """The dock must be reachable and operable without a pointer."""
    page.goto(BASE_URL, wait_until="networkidle", timeout=20_000)
    found = False
    for _ in range(40):
        page.keyboard.press("Tab")
        found = page.evaluate(
            """() => {
                const active = document.activeElement;
                const dock = document.querySelector('.dock-wrap nav[aria-label="بخش‌ها"]');
                return Boolean(
                    active && dock && dock.contains(active)
                    && active.getAttribute('aria-current') !== 'page'
                );
            }"""
        )
        if found:
            break
    if not found:
        raise AssertionError(f"{label}: Tab never reached a dock tab other than the current page")
    page.keyboard.press("Enter")
    page.wait_for_timeout(600)
    hash_after = page.evaluate("() => window.location.hash")
    if hash_after in {"", "#/", "#/home"}:
        raise AssertionError(
            f"{label}: Enter on the dock did not change the route, hash={hash_after!r}"
        )


def main() -> int:
    page_errors: list[str] = []
    console_errors: list[str] = []
    console_messages: list[str] = []
    api_route_hits: list[dict] = []
    request_urls: list[str] = []
    calls: list[dict] = []
    draft_requests = 0

    candidate = {
        "doi": "10.1234/e2e",
        "title": INJECTED_TITLE,
        "authors": ["A. Writer"],
        "year": 2024,
        "type": "journal-article",
        "publisher": "Example Press",
        "venue": "Example Journal",
        "url": "https://doi.org/10.1234/e2e",
    }
    discovery = {
        "ok": True,
        "mode": "discovery",
        "version": "1.1.0",
        "provider": "Crossref",
        "total_returned": 1,
        "candidates": [candidate],
        "plan": [{
            "doi": candidate["doi"],
            "category": "concept",
            "keyword": "Survey + recommender systems",
            "area": "",
            "subject": "",
            "search_evidence": {
                "query": "Survey + recommender systems",
                "doi": candidate["doi"],
                "url": "https://api.crossref.org/works?query=e2e",
                "searched_at": "2026-11-23T00:00:00Z",
            },
        }],
    }
    verification = {
        "ok": True,
        "mode": "sources",
        "version": "1.1.0",
        "language": "fa",
        "summary": {"approved": 1, "pending": 1, "rejected": 1, "errors": 1},
        "results": [
            {
                "article": {
                    "title": INJECTED_TITLE,
                    "doi": candidate["doi"],
                    "url": candidate["url"],
                    "type": "journal",
                    "year": 2024,
                    "tier": "B",
                    "notes": {
                        "fa": "علت Pending: شواهد بازبین هنوز ثبت نشده است.",
                        "en": "Pending: reviewer evidence is not recorded yet.",
                    },
                },
                "steps": {"S1": True},
                "verdict": "pending",
                "verified_steps": 1,
                "total_steps": 11,
            },
            {
                "article": {
                    "title": "Approved evidence record",
                    "doi": "10.1234/approved",
                    "url": "https://doi.org/10.1234/approved",
                    "type": "journal",
                    "year": 2024,
                    "tier": "A",
                    "notes": {
                        "fa": "علت Approved: شواهد لازم ثبت و بررسی شده‌اند.",
                        "en": "Required evidence was recorded and reviewed.",
                    },
                },
                "steps": {"S1": True, "S2": True},
                "verdict": "approved",
                "verified_steps": 11,
                "total_steps": 11,
            },
            {
                "article": {
                    "title": "Rejected evidence record",
                    "doi": "10.1234/rejected",
                    "url": "https://doi.org/10.1234/rejected",
                    "type": "journal",
                    "year": 2024,
                    "tier": "D",
                    "notes": {
                        "fa": "علت Rejected: شاهد معتبر با معیار پذیرش تطبیق ندارد.",
                        "en": "The submitted evidence does not meet the acceptance criteria.",
                    },
                },
                "steps": {"S1": False},
                "verdict": "rejected",
                "verified_steps": 1,
                "total_steps": 11,
            },
        ],
        "errors": [{"doi": "10.1234/provider-error", "message": "سرویس فراداده در دسترس نیست."}],
        "table_markdown": "# E2E verification report",
        "disclaimer": "Test response; not a real verification.",
    }
    draft_result = {
        "ok": True,
        "mode": "draft",
        "version": "1.1.0",
        "language": "fa",
        "summary": {
            "approved_sections": 1,
            "total_sections": 1,
            "passed": 1,
            "failed": 0,
            "pending": 0,
            "total_checks": 1,
        },
        "sections": [{
            "id": "abstract",
            "title": "چکیده",
            "passed": 1,
            "failed": 0,
            "pending": 0,
            "total": 1,
            "verdict": "approved",
        }],
        "checks": [{
            "id": "T1",
            "section": "abstract",
            "ok": True,
            "detail": "E2E test check",
            "label": "وجود چکیده",
            "step": "S1",
            "page": 1,
        }],
        "table_markdown": "# E2E draft report",
        "disclaimer": "Test response; not a real assessment.",
    }

    def api_route(route):
        nonlocal draft_requests
        request = route.request
        if urlsplit(request.url).path.rstrip("/") != "/api":
            route.continue_()
            return
        api_route_hits.append({"method": request.method, "url": request.url})
        if request.method == "GET":
            route.fulfill(
                status=200,
                content_type="application/json; charset=utf-8",
                body=json.dumps({
                    "ok": True,
                    "service": "article-finder",
                    "version": "1.1.0",
                    "capabilities": ["source-discovery", "source-verification", "draft-checking"],
                    "auth_mode": "public",
                    "auth_configured": False,
                }),
            )
            return
        if request.method != "POST":
            route.continue_()
            return
        payload = request.post_data_json
        calls.append({
            "action": payload.get("action"),
            "authorization": request.headers.get("authorization"),
            "metrics": [
                item.get("name")
                for item in payload.get("metrics") or []
                if isinstance(item, dict)
            ],
        })
        action = payload.get("action")
        if action == "discover_sources":
            route.fulfill(
                status=200,
                content_type="application/json; charset=utf-8",
                body=json.dumps(discovery, ensure_ascii=False),
            )
        elif action == "verify_sources":
            route.fulfill(
                status=200,
                content_type="application/json; charset=utf-8",
                body=json.dumps(verification, ensure_ascii=False),
            )
        elif action == "check_draft":
            draft_requests += 1
            if draft_requests == 1:
                route.fulfill(
                    status=200,
                    content_type="application/json; charset=utf-8",
                    body=json.dumps(draft_result, ensure_ascii=False),
                )
            else:
                route.fulfill(
                    status=401,
                    content_type="application/json; charset=utf-8",
                    body=json.dumps({"ok": False, "error": "کلید دسترسی معتبر نیست."}, ensure_ascii=False),
                )
        elif action == "report_vitals":
            route.fulfill(
                status=200,
                content_type="application/json; charset=utf-8",
                body=json.dumps({
                    "ok": True,
                    "recorded": len(payload.get("metrics") or []),
                }),
            )
        else:
            route.fulfill(
                status=400,
                content_type="application/json; charset=utf-8",
                body=json.dumps({"ok": False, "error": "Unknown E2E action"}),
            )

    with sync_playwright() as playwright:
        browser_name = os.environ.get("ARTICLE_FINDER_BROWSER", "chromium")
        if browser_name not in {"chromium", "firefox", "webkit"}:
            raise ValueError(f"Unsupported browser engine: {browser_name}")
        browser = getattr(playwright, browser_name).launch()
        context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=1,
            accept_downloads=True,
        )
        page = context.new_page()
        page.on("pageerror", lambda error: page_errors.append(str(error)))

        def collect_console(message):
            console_messages.append(message.text)
            if message.type == "error":
                console_errors.append(message.text)

        page.on("console", collect_console)
        page.on("request", lambda request: request_urls.append(request.url))
        page.route("**/*", api_route)

        candidates = [
            REPO_ROOT / "node_modules/axe-core/axe.min.js",
            Path("node_modules/axe-core/axe.min.js"),
        ]
        axe_bundle = next((path for path in candidates if path.is_file()), None)
        if axe_bundle is None:
            raise AssertionError(
                "Pinned axe-core bundle is missing: install axe-core so that "
                "node_modules/axe-core/axe.min.js exists at the repo root"
            )
        axe_source = axe_bundle.read_text(encoding="utf-8")
        page.route(
            "**/axe.min.js",
            lambda route: route.fulfill(
                status=200,
                content_type="application/javascript; charset=utf-8",
                body=axe_source,
            ),
        )

        try:
            response = page.goto(BASE_URL, wait_until="networkidle", timeout=20_000)
            assert response is not None and response.status == 200
            assert page.locator("html").get_attribute("lang") == "fa"
            assert page.locator("html").get_attribute("dir") == "rtl"
            assert_no_legacy_copy(page, "home")
            brand = page.locator("header .wordmark").first
            expect(brand).to_have_text("Article Finder")
            page.evaluate("async () => { await document.fonts.ready; }")
            brand_font = brand.evaluate("element => getComputedStyle(element).fontFamily")
            if "Space Grotesk" not in brand_font:
                raise AssertionError(f"brand wordmark is not using the display font: {brand_font}")
            if not page.evaluate("() => document.fonts.check('600 18px \"Space Grotesk Variable\"')"):
                raise AssertionError("the Space Grotesk display face did not load")
            stats = page.locator("dl dd")
            expect(stats.nth(0)).to_have_text("۱۱", timeout=5_000)
            expect(stats.nth(1)).to_have_text("۵۳", timeout=5_000)
            expect(stats.nth(2)).to_have_text("۶۰", timeout=5_000)
            assert_motion_is_alive(page, "home")

            # Mobile: the brand is the only thing in the header, and it is centered.
            assert_header_brand(page, "home 390x844")
            dock = page.locator('.dock-wrap nav[aria-label="بخش‌ها"]')
            if not dock.is_visible():
                raise AssertionError("the bottom dock should stay visible at 390px")
            if dock.locator("a").count() != 6:
                raise AssertionError("the bottom dock should carry all six routes")
            if not dock.locator('a[aria-current="page"]').is_visible():
                raise AssertionError("the bottom dock should mark the current route")
            assert_no_empty_controls(page, "home")
            assert_no_horizontal_overflow(page, "home 390x844")
            assert_min_target_size(page, "home 390x844")

            # Keyboard entry: the skip link turns into a real 44px control and
            # moves focus into <main>. Safari/WebKit skips links in the Tab
            # order unless full keyboard access is on, so focus it directly there.
            page.keyboard.press("Tab")
            skip_link = page.locator('a[href="#main"]')
            if not page.evaluate(
                "() => document.activeElement === document.querySelector('a[href=\"#main\"]')"
            ):
                skip_link.focus()
            if not page.evaluate(
                "() => document.activeElement === document.querySelector('a[href=\"#main\"]')"
            ):
                raise AssertionError("the skip link could not take focus")
            skip_box = skip_link.bounding_box() or {}
            if skip_box.get("height", 0) < 44:
                raise AssertionError(f"the skip link is not a 44px target: {skip_box}")
            page.keyboard.press("Enter")
            if page.evaluate("() => document.activeElement && document.activeElement.id") != "main":
                raise AssertionError("the skip link did not move focus to <main>")
            page.evaluate("() => window.scrollTo(0, 0)")

            # Measure the real initial payload before injecting axe-core.
            performance = page.evaluate("""() => {
                const navigation = performance.getEntriesByType("navigation")[0];
                const resources = performance.getEntriesByType("resource");
                return {
                    dom_content_loaded_ms: navigation.domContentLoadedEventEnd,
                    load_ms: navigation.loadEventEnd,
                    transfer_bytes: resources.reduce((sum, item) => sum + item.transferSize, 0)
                };
            }""")
            if performance["dom_content_loaded_ms"] > 5000:
                raise AssertionError("DOM content loaded exceeded 5s: " + json.dumps(performance))
            if performance["load_ms"] > 7000:
                raise AssertionError("Page load exceeded 7s: " + json.dumps(performance))
            if performance["transfer_bytes"] > 1_000_000:
                raise AssertionError(
                    "Initial resource transfer exceeded 1 MB: " + json.dumps(performance)
                )

            page.set_viewport_size({"width": 768, "height": 1024})
            assert_header_brand(page, "home 768x1024")
            assert_no_horizontal_overflow(page, "home 768x1024")

            page.add_script_tag(url=BASE_URL.rstrip("/") + "/axe.min.js")
            run_axe(page, "home")

            # Key button: public deployments carry no key control in the header;
            # it lives in the footer for servers that still ask for one.
            if page.locator('header [aria-haspopup="dialog"]').count() != 0:
                raise AssertionError("a public deployment should not ask for a key in the header")

            # API key lives in sessionStorage only; it is sent as a Bearer header.
            page.get_by_role("button", name="کلید سرور", exact=True).click()
            key_input = page.locator('[data-testid="api-key"]')
            expect(key_input).to_be_visible()
            if page.evaluate("() => document.activeElement?.getAttribute('data-testid')") != "api-key":
                raise AssertionError("the key dialog should focus its input on open")
            if page.evaluate("() => document.getElementById('root')?.inert !== true"):
                raise AssertionError("the background app should be inert while the dialog is open")
            for _ in range(10):
                page.keyboard.press("Tab")
            if not page.evaluate("() => document.activeElement?.closest('[role=dialog]') !== null"):
                raise AssertionError("Tab escaped the modal dialog")
            page.keyboard.press("Escape")
            expect(key_input).to_be_hidden()
            if page.evaluate("() => document.getElementById('root')?.inert !== false"):
                raise AssertionError("the background app should be interactive after close")
            page.get_by_role("button", name="کلید سرور", exact=True).click()
            expect(key_input).to_be_visible()
            key_input.fill(API_KEY)
            page.locator('[data-testid="api-key-save"]').click()
            expect(key_input).to_be_hidden()
            stored_key = page.evaluate("() => sessionStorage.getItem('article-finder-key')")
            if stored_key != API_KEY:
                raise AssertionError(f"sessionStorage key mismatch: {stored_key!r}")

            # Workspace: plan -> discovery -> gates -> results.
            page.evaluate("() => { window.location.hash = '#/workspace'; }")
            expect(page.locator('[data-testid="topic"]')).to_be_visible()
            assert_no_legacy_copy(page, "workspace")
            if page.locator("select").count() != 0:
                raise AssertionError(
                    "the workshop should use the design-system listbox, not a native <select>"
                )
            lead_select = page.locator('[data-testid="lead-select"]')
            if lead_select.inner_text().strip() != "Survey":
                raise AssertionError(
                    "the allowed keyword select should default to Survey, got "
                    f"{lead_select.inner_text().strip()!r}"
                )
            lead_select.click()
            option_labels = [row.inner_text().strip() for row in page.get_by_role("option").all()]
            if "Survey" not in option_labels:
                raise AssertionError("Survey is missing from the allowed keyword options")
            page.keyboard.press("Escape")
            page.locator('[data-testid="topic"]').fill("hybrid recommender systems")
            page.locator('[data-testid="area"]').fill("data science")
            page.locator('[data-testid="subject"]').fill("hybrid recommender systems")
            discover = page.locator('[data-testid="discover"]')
            expect(discover).to_be_enabled()
            discover.click()

            candidate_card = page.locator('[data-testid="candidate"]').first
            expect(candidate_card).to_be_visible()
            if candidate_card.get_attribute("data-doi") != candidate["doi"]:
                raise AssertionError("candidate doi does not match the discovery fixture")
            expect(candidate_card).to_have_attribute("aria-pressed", "true")
            if candidate_card.locator("img").count() != 0:
                raise AssertionError("discovery rendered an injected image element")
            if INJECTED_TITLE not in page.locator('[data-testid="candidate"]').first.inner_text():
                raise AssertionError("injected title was not rendered as text in discovery")
            assert_no_horizontal_overflow(page, "workspace discovery 768x1024")

            page.locator('[data-testid="add-selected"]').click()
            reviewer = page.locator('[data-testid="reviewer"]')
            expect(reviewer).to_be_visible()
            verify_buttons = page.locator('[data-testid^="verify-"]')
            if verify_buttons.count() != 2:
                raise AssertionError(f"expected two verify buttons, got {verify_buttons.count()}")
            if page.locator('[data-testid="verify-summary"]').count() != 1:
                raise AssertionError("the summary verify button lost its own test id")
            if page.locator('[data-testid="verify-gates"]').count() != 1:
                raise AssertionError("the gate-panel verify button lost its own test id")
            expect(verify_buttons.first).to_be_disabled()
            reviewer.fill("reviewer-1")
            expect(verify_buttons.first).to_be_enabled()
            verify_buttons.first.click()

            results = page.locator('[data-testid="results"]')
            expect(results).to_be_visible(timeout=10_000)
            expect(page.locator('[data-testid="result-item"]')).to_have_count(3)
            for verdict in ("approved", "pending", "rejected"):
                count = page.locator(
                    f'[data-testid="result-item"][data-verdict="{verdict}"]'
                ).count()
                if count != 1:
                    raise AssertionError(f"expected exactly one {verdict} record, got {count}")

            pending_record = page.locator(
                '[data-testid="result-item"][data-verdict="pending"]'
            )
            if INJECTED_TITLE not in pending_record.inner_text():
                raise AssertionError("injected title was not rendered as text in results")
            if results.locator("img").count() != 0:
                raise AssertionError("results rendered an injected image element")

            disclaimer = page.locator('[data-testid="result-disclaimer"]')
            expect(disclaimer).to_contain_text("Test response; not a real verification.")
            error_list = page.locator('[data-testid="error-list"]')
            expect(error_list).to_be_visible()
            expect(error_list).to_contain_text("10.1234/provider-error")
            expect(error_list).to_contain_text("سرویس فراداده در دسترس نیست.")

            run_axe(page, "workspace results")
            assert_min_target_size(page, "workspace results")

            # Key handling: Bearer header yes, URL/console/localStorage no.
            verify_calls = [item for item in calls if item["action"] == "verify_sources"]
            if not verify_calls:
                raise AssertionError(f"verify_sources was never called: {calls}")
            if not any(item["authorization"] == f"Bearer {API_KEY}" for item in calls):
                raise AssertionError(f"Bearer header was not sent: {calls}")
            if page.evaluate("() => localStorage.length") != 0:
                raise AssertionError(
                    "localStorage must stay empty: "
                    + json.dumps(page.evaluate("() => Object.keys(localStorage)"))
                )
            if API_KEY in page.url:
                raise AssertionError("API key leaked into the page URL")
            leaked_urls = [url for url in request_urls if API_KEY in url]
            if leaked_urls:
                raise AssertionError(f"API key leaked into request URLs: {leaked_urls}")
            leaked_console = [text for text in console_messages if API_KEY in text]
            if leaked_console:
                raise AssertionError(f"API key leaked into console messages: {leaked_console}")

            # Field vitals: one bounded payload leaves the page when it hides,
            # and it carries a real metric instead of a placeholder.
            page.evaluate(
                """() => {
                    Object.defineProperty(document, 'visibilityState', {
                        value: 'hidden', configurable: true,
                    });
                    document.dispatchEvent(new Event('visibilitychange'));
                    Object.defineProperty(document, 'visibilityState', {
                        value: 'visible', configurable: true,
                    });
                }"""
            )
            page.wait_for_timeout(400)
            vitals_calls = [item for item in calls if item["action"] == "report_vitals"]
            if not vitals_calls:
                raise AssertionError("the dashboard never reported field vitals")
            if "LCP" not in vitals_calls[0]["metrics"]:
                raise AssertionError(
                    f"the vitals payload carries no LCP: {vitals_calls[0]['metrics']}"
                )

            for width, height in RESPONSIVE_WIDTHS:
                page.set_viewport_size({"width": width, "height": height})
                assert_no_horizontal_overflow(page, f"workspace results {width}x{height}")

            # Draft review reuses the header key; second call returns 401 for the toast.
            page.evaluate("() => { window.location.hash = '#/draft'; }")
            draft_text = page.locator('[data-testid="draft-text"]')
            expect(draft_text).to_be_visible()
            draft_text.fill(
                "# عنوان\nاین متن برای اجرای آزمون مرورگر و بررسی رابط نوشته شده است.\n\n"
                "## چکیده\nمتن آزمایشی چکیده مقاله."
            )
            draft_check = page.locator('[data-testid="draft-check"]')
            expect(draft_check).to_be_enabled()
            draft_check.click()
            draft_results = page.locator('[data-testid="draft-results"]')
            expect(draft_results).to_be_visible(timeout=10_000)
            expect(draft_results).to_contain_text("وجود چکیده")
            if not any(item["action"] == "check_draft" for item in calls):
                raise AssertionError(f"check_draft was never called: {calls}")

            draft_check.click()
            error_toast = page.locator('[role="status"]').filter(
                has_text="کلید دسترسی"
            )
            expect(error_toast.first).to_be_visible(timeout=8_000)
            expect(error_toast.first).to_contain_text("کلید دسترسی معتبر نیست.")
            if draft_requests != 2:
                raise AssertionError(f"expected two check_draft calls, got {draft_requests}")

            # Deck map: 53 steps, and it must stay inside the viewport.
            page.evaluate("() => { window.location.hash = '#/deck'; }")
            deck_heading = page.get_by_role("heading", level=1)
            expect(deck_heading).to_contain_text("۵۳")
            expect(deck_heading).to_contain_text("قدم")
            assert_no_legacy_copy(page, "deck")
            assert_no_empty_controls(page, "deck")
            for width, height in RESPONSIVE_WIDTHS:
                page.set_viewport_size({"width": width, "height": height})
                assert_no_horizontal_overflow(page, f"deck {width}x{height}")
            assert_min_target_size(page, "deck map")
            run_axe(page, "deck map")

            # The remaining static routes take the same audit, so the six-route
            # accessibility claim is backed by the suite rather than by hand.
            for route in ("draft", "pdf", "help"):
                page.evaluate(f"() => {{ window.location.hash = '#/{route}'; }}")
                page.wait_for_load_state("networkidle")
                page.wait_for_timeout(800)
                if route == "pdf":
                    direction = page.evaluate(
                        """() => {
                            const title = [...document.querySelectorAll('h1, h2, h3')].find(
                                (el) => el.textContent.trim() === 'فایلی باز نشده'
                            );
                            return title ? getComputedStyle(title).direction : null;
                        }"""
                    )
                    if direction != "rtl":
                        raise AssertionError(
                            f"the PDF empty-state title should stay RTL, got {direction!r}"
                        )

                    # The canvas used to widen the whole card on every page turn
                    # after a zoom; the frame must stay put and the page must not scroll sideways.
                    page.set_viewport_size({"width": 390, "height": 844})
                    page.locator('input[type="file"]').first.set_input_files(
                        files=[
                            {
                                "name": "two-pages.pdf",
                                "mimeType": "application/pdf",
                                "buffer": base64.b64decode(TWO_PAGE_PDF),
                            }
                        ]
                    )
                    expect(page.locator("canvas[aria-label]")).to_be_visible(timeout=20_000)
                    page.get_by_role("button", name="بزرگ‌تر").click()
                    page.wait_for_timeout(900)
                    frame_before = page.evaluate(
                        "() => Math.round(document.querySelector('.pdf-frame').clientWidth)"
                    )
                    page.get_by_role("button", name="بعدی").click()
                    page.wait_for_timeout(1400)
                    frame_after = page.evaluate(
                        "() => Math.round(document.querySelector('.pdf-frame').clientWidth)"
                    )
                    if abs(frame_after - frame_before) > 1:
                        raise AssertionError(
                            "the PDF frame grew while paginating: "
                            f"{frame_before} -> {frame_after}"
                        )
                    assert_no_horizontal_overflow(page, "pdf zoomed page 2")
                if route == "help":
                    # The key control moved out of the header into the help menu.
                    key_entry = page.locator('main button[aria-haspopup="dialog"]')
                    if key_entry.count() != 1:
                        raise AssertionError(
                            f"the help page should carry one key entry, found {key_entry.count()}"
                        )
                    key_entry.click()
                    expect(page.locator('[data-testid="api-key"]')).to_be_visible()
                    page.keyboard.press("Escape")
                    expect(page.locator('[data-testid="api-key"]')).to_be_hidden()
                run_axe(page, route)

            if page_errors:
                raise AssertionError("browser page errors: " + "; ".join(page_errors))

            # Boot screen: it mounts once and then leaves the DOM, so nothing blocks the app.
            boot_page = context.new_page()
            boot_page.add_init_script(
                """
                window.__bootSeen = false;
                window.__marks = null;
                new MutationObserver(function () {
                  if (document.querySelector('.boot-screen')) window.__bootSeen = true;
                }).observe(document, { childList: true, subtree: true });
                (function watch() {
                  var group = document.querySelector('.boot-marks');
                  if (!window.__marks && group && parseFloat(getComputedStyle(group).opacity) > 0.5) {
                    window.__marks = Array.prototype.map.call(group.querySelectorAll('img'), function (image) {
                      return { src: image.getAttribute('src'), complete: image.complete, width: image.naturalWidth };
                    });
                  }
                  if (!window.__marks) requestAnimationFrame(watch);
                })();
                """
            )
            try:
                boot_page.route("**/*", api_route)
                boot_page.goto(BASE_URL, wait_until="networkidle", timeout=20_000)
                if not boot_page.evaluate("() => window.__bootSeen === true"):
                    raise AssertionError("the boot screen never mounted")
                marks = boot_page.evaluate("() => window.__marks")
                if not marks or len(marks) != 2:
                    raise AssertionError(f"boot marks were not revealed together: {marks!r}")
                if not all(item["complete"] and item["width"] > 0 for item in marks):
                    raise AssertionError(f"a boot mark was revealed before it decoded: {marks!r}")
                # The splash reports its real stage, not an invented percentage.
                splash_text = boot_page.evaluate(
                    "() => document.querySelector('.boot-screen')?.innerText ?? ''"
                )
                if "٪" in splash_text or "درصد" in splash_text:
                    raise AssertionError(
                        f"the splash still shows a percentage: {splash_text!r}"
                    )
                if boot_page.locator('[data-testid="boot-stage"]').count() != 1:
                    raise AssertionError("the splash stage label is missing")
                assert_no_horizontal_overflow(boot_page, "boot screen 390x844")
                expect(boot_page.locator(".boot-screen")).to_have_count(0, timeout=9_000)
            finally:
                boot_page.close()

            # The splash is part of the product, so it is audited too: its timers
            # are frozen with the clock so it cannot leave mid-audit, and the
            # Paladins maker face has to be loaded before the marks are shown.
            splash_page = context.new_page()
            try:
                splash_page.route("**/*", api_route)
                splash_page.route(
                    "**/axe.min.js",
                    lambda route: route.fulfill(
                        status=200,
                        content_type="application/javascript; charset=utf-8",
                        body=axe_source,
                    ),
                )
                splash_page.clock.install()
                splash_page.goto(BASE_URL, wait_until="domcontentloaded", timeout=20_000)
                expect(splash_page.locator(".boot-screen")).to_have_count(1, timeout=5_000)
                splash_page.add_script_tag(url=BASE_URL.rstrip("/") + "/axe.min.js")
                splash_font = splash_page.evaluate(
                    """() => {
                      const made = [...document.querySelectorAll('.maker-mark')];
                      return {
                        loaded: document.fonts.check('16px Paladins'),
                        families: made.map((node) => getComputedStyle(node).fontFamily.split(',')[0]),
                        sizes: made.map((node) => getComputedStyle(node).fontSize),
                      };
                    }"""
                )
                if not splash_font["loaded"] or any(name != "Paladins" for name in splash_font["families"]):
                    raise AssertionError(f"the maker face did not apply: {splash_font!r}")
                if splash_font["sizes"] != ["18px", "30px"]:
                    raise AssertionError(f"the maker mark sizes changed: {splash_font['sizes']!r}")
                splash_violations = splash_page.evaluate(
                    """async (tags) => {
                      const target = document.querySelector('.boot-screen');
                      if (!target) return [{ id: 'missing-splash', nodes: 1 }];
                      const result = await window.axe.run(target, {
                        runOnly: { type: 'tag', values: tags },
                      });
                      return result.violations.map((item) => ({
                        id: item.id, nodes: item.nodes.length,
                      }));
                    }""",
                    AXE_TAGS,
                )
                if splash_violations:
                    raise AssertionError(
                        "WCAG 2.2 AA violations on boot screen: "
                        + json.dumps(splash_violations, ensure_ascii=False)
                    )
                # The splash schedules its dwell only after the font/metrics
                # promises resolve, so one big jump can land before the timer
                # exists. Step the clock instead of jumping it once.
                for _ in range(12):
                    if splash_page.locator(".boot-screen").count() == 0:
                        break
                    splash_page.clock.fast_forward(1_000)
                expect(splash_page.locator(".boot-screen")).to_have_count(0, timeout=5_000)
            finally:
                splash_page.close()

            # A click on «رد کردن» leaves the splash immediately, and a second
            # visit in the same session is shorter than the first one. The
            # dismissal time is measured in the page (press -> removed), because
            # Playwright's own click takes ~0.9s to become actionable in Firefox
            # and WebKit and that wait is not the app's doing.
            skip_page = context.new_page()
            try:
                skip_page.route("**/*", api_route)
                skip_page.add_init_script(
                    """
                    window.__boot = { face: null, gone: null, press: null };
                    document.addEventListener('pointerdown', function () {
                      if (window.__boot.press === null) window.__boot.press = performance.now();
                    }, true);
                    new MutationObserver(function () {
                      var mark = window.__boot;
                      var screen = document.querySelector('.boot-screen');
                      if (screen && mark.face === null) mark.face = performance.now();
                      if (!screen && mark.face !== null && mark.gone === null) {
                        mark.gone = performance.now();
                      }
                    }).observe(document, { childList: true, subtree: true });
                    """
                )
                skip_page.goto(BASE_URL, wait_until="domcontentloaded", timeout=20_000)
                skip = skip_page.locator('[data-testid="boot-skip"]')
                expect(skip).to_be_visible(timeout=5_000)
                skip.click()
                expect(skip_page.locator(".boot-screen")).to_have_count(0, timeout=3_000)
                dismissed = skip_page.evaluate(
                    "() => window.__boot.press !== null && window.__boot.gone !== null"
                    " ? window.__boot.gone - window.__boot.press : null"
                )
                if dismissed is None or dismissed > 800:
                    raise AssertionError(
                        f"the skip button did not dismiss the splash promptly: {dismissed!r}ms"
                    )

                skip_page.reload(wait_until="domcontentloaded", timeout=20_000)
                # The timeout only has to outlast the 3s hold plus the 320ms fade;
                # the measured value below is what proves the shorter hold.
                expect(skip_page.locator(".boot-screen")).to_have_count(0, timeout=6_000)
                second_visit = skip_page.evaluate(
                    "() => window.__boot.face !== null && window.__boot.gone !== null"
                    " ? window.__boot.gone - window.__boot.face : null"
                )
                if second_visit is None or second_visit > 3_800:
                    raise AssertionError(
                        "a repeat visit does not match the shorter 3s hold: "
                        f"{second_visit!r}ms"
                    )
            finally:
                skip_page.close()

            # Desktop: the dock sits at the bottom exactly as on the phone, and
            # the floating header carries only the brand, the status and the key.
            page.set_viewport_size({"width": 1440, "height": 900})
            page.evaluate("() => { window.location.hash = '#/home'; }")
            page.wait_for_timeout(700)
            dock = page.locator('.dock-wrap nav[aria-label="بخش‌ها"]')
            if not dock.is_visible():
                raise AssertionError("the dock should stay visible on desktop")
            if dock.locator("a").count() != 6:
                raise AssertionError("the dock should carry all six routes")
            if page.locator("header nav").count() != 0:
                raise AssertionError("the header should not carry the route menu")
            logo = page.locator("header img").first
            if not logo.evaluate("(el) => el.complete && el.naturalWidth > 0"):
                raise AssertionError("the emblem did not load")
            assert_header_brand(page, "home 1440x900")
            assert_no_horizontal_overflow(page, "home 1440x900 deck")
            assert_min_target_size(page, "home 1440x900 deck")

            # WCAG 1.4.10 and 1.4.12: the six routes must survive a 200% zoom and
            # the text-spacing overrides, so the accessibility claim is not only
            # the axe default run.
            for route in ("home", "workspace", "deck", "draft", "pdf", "help"):
                page.evaluate(f"() => {{ window.location.hash = '#/{route}'; }}")
                page.wait_for_timeout(500)
                assert_reflow_at_narrow_width(page, route)

            page.set_viewport_size({"width": 390, "height": 844})
            for route in ("home", "deck"):
                page.evaluate(f"() => {{ window.location.hash = '#/{route}'; }}")
                page.wait_for_timeout(500)
                assert_text_spacing_survives(page, route)

            keyboard_page = context.new_page()
            try:
                keyboard_page.route("**/*", api_route)
                assert_keyboard_route_change(keyboard_page, "home 390x844")
            finally:
                keyboard_page.close()

            # Reduced motion: counters land immediately and scroll reveals stay visible.
            reduced_context = browser.new_context(
                viewport={"width": 390, "height": 844},
                reduced_motion="reduce",
            )
            try:
                reduced_page = reduced_context.new_page()
                reduced_page.route("**/*", api_route)
                reduced_page.goto(BASE_URL, wait_until="networkidle", timeout=20_000)
                expect(reduced_page.locator("dl dd").nth(0)).to_have_text("۱۱")
                hidden = reduced_page.locator(".reveal-scroll:not(.is-visible)").count()
                if hidden != 0:
                    raise AssertionError(
                        f"reduced motion left {hidden} scroll-reveal blocks hidden"
                    )
                assert_no_legacy_copy(reduced_page, "home (reduced motion)")
            finally:
                reduced_context.close()
        except Exception as error:
            raise AssertionError(
                f"{error}; page_errors={page_errors}; console_errors={console_errors}; "
                f"calls={json.dumps(calls, ensure_ascii=False)}; "
                f"api_route_hits={json.dumps(api_route_hits, ensure_ascii=False)}"
            ) from error
        finally:
            context.close()
            browser.close()

    accessibility_result = f"WCAG 2.2 AA axe-core audit passed in {browser_name}"
    print(
        "Browser E2E passed: hash routing, responsive dashboard, discovery, safe text rendering, "
        "gates and verdicts, API-key handling (sessionStorage only), draft success and 401 toast, "
        "deck map, " + accessibility_result + "; performance budgets. "
        + json.dumps(performance, ensure_ascii=False)
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
