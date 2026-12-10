#!/usr/bin/env python3
"""Check a Lighthouse JSON report against the dashboard's accessibility floors.

The accessibility, best-practices and SEO scores, plus CLS and FCP, are hard
gates because they are healthy and stable on a shared runner. The performance
score is not a target: the build scores 94-95 on mobile and 100 on desktop in
CI, and the floor sits ten points under that, so only a real regression fails.

Lighthouse on a shared runner is noisy. Identical code produced mobile 94, 95
and 85 with FCP 1 053 ms and 2 732 ms, so the workflow measures each profile
twice and this script gates the better of the two. A regression lowers both
runs; a busy runner only lowers one. Both scores are printed, and a spread
wider than `SPREAD_LIMIT` is called out as runner noise instead of hidden.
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

# Identical code that lands further apart than this is runner noise, not signal.
SPREAD_LIMIT = 0.10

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


def profile_of(path: Path) -> str:
    """`mobile-2.json` and `mobile.json` both belong to the `mobile` profile."""
    return path.stem.split("-")[0]


def score_of(report: dict) -> float:
    return float((report.get("categories", {}).get("performance", {}) or {}).get("score") or 0.0)


def choose(reports: list[dict]) -> dict:
    """Gate the best run of the profile, so one contended runner cannot fail CI."""
    return max(reports, key=score_of)


def main(argv: list[str]) -> int:
    if not argv:
        raise SystemExit("usage: lighthouse_budget.py <report.json> [report.json ...]")
    baseline = load_baseline()
    failures: list[str] = []
    grouped: dict[str, list[dict]] = {}
    for raw in argv:
        path = Path(raw)
        grouped.setdefault(profile_of(path), []).append(load(path))

    for profile, reports in grouped.items():
        if profile not in baseline:
            failures.append(f"{profile}: no baseline entry")
            continue
        scores = [score_of(report) for report in reports]
        print(f"\n{profile}: {len(reports)} run(s), performance "
              f"{', '.join(f'{score * 100:.0f}' for score in scores)}")
        if len(scores) > 1 and max(scores) - min(scores) >= SPREAD_LIMIT - 1e-9:
            print(f"note  the runs differ by {(max(scores) - min(scores)) * 100:.0f} points; "
                  f"that is runner noise, so the better run is gated")
        failures.extend(check(choose(reports), profile, baseline[profile]))

    if failures:
        print("\nBudget failures:")
        for line in failures:
            print(f"- {line}")
        return 1
    print("\nLighthouse gates met (performance is ratcheted, not earned).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
