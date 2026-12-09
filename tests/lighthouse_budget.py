#!/usr/bin/env python3
"""Check a Lighthouse JSON report against the dashboard's accessibility floors.

The accessibility, best-practices and SEO scores, plus CLS and FCP, are hard
gates because they are healthy and stable on a shared runner. The performance
score is not a target: the SPA currently scores in the sixties on desktop and
the fifties on a throttled phone, so it is gated as a *regression ratchet*
against the committed baseline. A change that makes it worse fails; the poor
absolute number stays visible in the log and in `docs/performance.md`.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HARD_SCORES = {
    "accessibility": 0.95,
    "best-practices": 0.90,
    "seo": 0.90,
}

HARD_METRICS = {
    "first-contentful-paint": ("ms", 2500.0),
    "cumulative-layout-shift": ("", 0.1),
}

# Reported for every run; not a gate because a shared runner moves it a lot.
REPORTED_METRICS = {
    "largest-contentful-paint": "ms",
    "total-blocking-time": "ms",
    "speed-index": "ms",
}

# A run may drop this much below the committed baseline before it fails.
RATCHET_TOLERANCE = 0.04

BASELINE_FILE = Path(__file__).with_name("lighthouse-baseline.json")


def load(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise SystemExit(f"cannot read the Lighthouse report {path}: {error}")


def load_baseline() -> dict:
    try:
        return json.loads(BASELINE_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise SystemExit(f"cannot read the Lighthouse baseline {BASELINE_FILE}: {error}")


def check(report: dict, label: str, baseline: dict) -> list[str]:
    failures: list[str] = []
    print(f"\n== {label} ==")
    categories = report.get("categories", {})
    for name, floor in HARD_SCORES.items():
        score = categories.get(name, {}).get("score")
        if score is None:
            failures.append(f"{label}: category {name} is missing from the report")
            continue
        print(f"gate  {name:<15} {score * 100:5.1f} / floor {floor * 100:.0f}  "
              f"{'ok' if score >= floor else 'FAIL'}")
        if score < floor:
            failures.append(f"{label}: {name} score {score * 100:.1f} is below {floor * 100:.0f}")

    measured = categories.get("performance", {}).get("score")
    committed = baseline.get("performance")
    if measured is None or committed is None:
        failures.append(f"{label}: the performance baseline is missing")
    else:
        floor = max(0.0, committed - RATCHET_TOLERANCE)
        print(f"gate  {'performance':<15} {measured * 100:5.1f} / ratchet {floor * 100:.0f} "
              f"(baseline {committed * 100:.0f}, not a target)  "
              f"{'ok' if measured >= floor else 'FAIL'}")
        if measured < floor:
            failures.append(
                f"{label}: performance {measured * 100:.1f} fell below the "
                f"{floor * 100:.0f} regression ratchet"
            )

    audits = report.get("audits", {})
    for audit_id, (unit, ceiling) in HARD_METRICS.items():
        value = audits.get(audit_id, {}).get("numericValue")
        if value is None:
            failures.append(f"{label}: metric {audit_id} has no numeric value")
            continue
        print(f"gate  {audit_id:<26} {value:8.1f} {unit:<3} ceiling {ceiling:<6} "
              f"{'ok' if value <= ceiling else 'FAIL'}")
        if value > ceiling:
            failures.append(
                f"{label}: {audit_id} {value:.1f}{unit} exceeds the {ceiling}{unit} budget"
            )

    for audit_id, unit in REPORTED_METRICS.items():
        value = audits.get(audit_id, {}).get("numericValue")
        if value is None:
            continue
        print(f"info  {audit_id:<26} {value:8.1f} {unit}   (reported, not a gate)")
    return failures


def main(argv: list[str]) -> int:
    if not argv:
        raise SystemExit("usage: lighthouse_budget.py <report.json> [report.json ...]")
    baseline = load_baseline()
    failures: list[str] = []
    for raw in argv:
        path = Path(raw)
        label = path.stem
        failures.extend(check(load(path), label, baseline[label]))
    if failures:
        print("\nBudget failures:")
        for line in failures:
            print(f"- {line}")
        return 1
    print("\nLighthouse gates met (performance is ratcheted, not earned).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
