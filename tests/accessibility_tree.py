#!/usr/bin/env python3
"""Read the accessibility tree a screen reader navigates, route by route.

axe-core runs on the DOM; NVDA and VoiceOver read the platform accessibility
tree instead. This opens Chromium with the renderer's accessibility tree forced
on, asks Chrome DevTools for that tree, and asserts the things a screen reader
needs to find its way:

- one level-1 heading per route, and no skipped level on the way down
- a `main` landmark
- a name on every link, button and field
- a name on every image, unless it is explicitly hidden

It is not a substitute for a live screen-reader session: it proves the tree a
reader consumes is complete, not that a particular reader announces it well.
"""
from __future__ import annotations

import os

from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("ARTICLE_FINDER_BASE_URL", "http://127.0.0.1:4180")
ROUTES = ("home", "workspace", "deck", "draft", "pdf", "help")
VIEWPORTS = ((390, 844, "mobile"), (1440, 900, "desktop"))
INTERACTIVE = {"link", "button", "textbox", "combobox", "checkbox", "radio", "switch", "tab"}
NAMELESS_OK = {"generic", "none", "paragraph", "text", "StaticText"}


def ax_nodes(page) -> list[dict]:
    session = page.context.new_cdp_session(page)
    try:
        tree = session.send("Accessibility.getFullAXTree")
    finally:
        session.detach()
    return [node for node in tree.get("nodes", []) if not node.get("ignored")]


def headings_in_document_order(page) -> list[tuple[int, str]]:
    """Return (level, name) for every heading, walked in document order.

    `getFullAXTree` hands nodes back breadth-first, so its order is not the
    reading order; the heading sequence has to come from the DOM.
    """
    tags = page.evaluate(
        "() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]"
        ".map((el) => +el.tagName.slice(1))"
    )
    session = page.context.new_cdp_session(page)
    headings: list[tuple[int, str]] = []
    try:
        root = session.send("DOM.getDocument", {"depth": -1})["root"]["nodeId"]
        found = session.send(
            "DOM.querySelectorAll", {"nodeId": root, "selector": "h1,h2,h3,h4,h5,h6"}
        )["nodeIds"]
        for tag_level, node_id in zip(tags, found):
            partial = session.send(
                "Accessibility.getPartialAXTree",
                {"nodeId": node_id, "fetchRelatives": False},
            ).get("nodes", [])
            if not partial or partial[0].get("ignored"):
                continue  # hidden from the reader, so not part of its outline
            node = partial[0]
            headings.append((level_of(node) or tag_level, name_of(node)))
        return headings
    finally:
        session.detach()


def role_of(node: dict) -> str:
    return str((node.get("role") or {}).get("value") or "")


def name_of(node: dict) -> str:
    return str((node.get("name") or {}).get("value") or "").strip()


def level_of(node: dict) -> int:
    for prop in node.get("properties") or []:
        if prop.get("name") == "level":
            value = (prop.get("value") or {}).get("value")
            if isinstance(value, int):
                return value
    return 0


def audit(page, label: str) -> list[str]:
    problems: list[str] = []
    nodes = ax_nodes(page)
    roles = [role_of(node) for node in nodes]

    if roles.count("main") == 0:
        problems.append(f"{label}: no main landmark")

    headings = headings_in_document_order(page)
    levels = [level for level, _ in headings]
    if not levels:
        problems.append(f"{label}: no heading at all")
    else:
        if levels[0] != 1:
            problems.append(f"{label}: the first heading is level {levels[0]}, not 1")
        if levels.count(1) != 1:
            problems.append(f"{label}: {levels.count(1)} level-1 headings, expected exactly 1")
    previous = 0
    for level in levels:
        if previous and level > previous + 1:
            problems.append(f"{label}: heading jumps from {previous} to {level}")
            break
        previous = level

    for node in nodes:
        role = role_of(node)
        if role in INTERACTIVE and not name_of(node):
            problems.append(f"{label}: {role} without an accessible name")
            break
        if role == "image" and not name_of(node):
            problems.append(f"{label}: image without an accessible name")
            break
    return problems


def main() -> int:
    failures: list[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get("CHROME_PATH") or None,
            headless=True,
            args=["--force-renderer-accessibility"],
        )
        for width, height, profile in VIEWPORTS:
            context = browser.new_context(viewport={"width": width, "height": height})
            page = context.new_page()
            page.goto(f"{BASE_URL}/#/home", wait_until="load", timeout=60000)
            page.wait_for_timeout(1500)
            for route in ROUTES:
                page.evaluate(f"() => {{ window.location.hash = '#/{route}'; }}")
                page.wait_for_timeout(900)
                failures.extend(audit(page, f"{route}/{profile}"))
            context.close()
        browser.close()

    if failures:
        print("Accessibility tree audit failed:")
        for failure in failures:
            print(" -", failure)
        return 1
    print(f"Accessibility tree audit passed for {', '.join(ROUTES)} at mobile and desktop.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
