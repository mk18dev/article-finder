#!/usr/bin/env python3
"""Check a Lighthouse JSON report against the dashboard's hard floors.

The floors are deliberately below the measured values: a shared CI runner is
slower and noisier than a laptop, so a tight budget would fail on machine noise
instead of on a regression. Every number and the score are printed, so a drop is
visible in the log even when the run still passes.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# category -> minimum score
SCORE_FLOORS = {
    "performance": 0.75,
    "accessibility": 0.95,
    "best-practices": 0.90,
    "seo": 0.90,
}

# audit id -> (unit, maximum)
METRIC_CEILINGS = {
    "first-contentful-paint": ("ms", 2500.0),
    "largest-contentful-paint": ("ms", 3000.0),
    "total-blocking-time": ("ms", 400.0),
    "cumulative-layout-shift": ("", 0.1),
    "speed-index": ("ms", 4000.0),
}


def load(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise SystemExit(f"cannot read the Lighthouse report {path}: {error}")


def check(report: dict, label: str) -> list[str]:
    failures: list[str] = []
    print(f"\n== {label} ==")
    for name, floor in SCORE_FLOORS.items():
        category = report.get("categories", {}).get(name, {})
        score = category.get("score")
        if score is None:
            failures.append(f"{label}: category {name} is missing from the report")
            continue
        status = "ok" if score >= floor else "FAIL"
        print(f"score {name:<15} {score * 100:5.1f} / floor {floor * 100:.0f}  {status}")
        if score < floor:
            failures.append(f"{label}: {name} score {score * 100:.1f} is below {floor * 100:.0f}")
    for audit_id, (unit, ceiling) in METRIC_CEILINGS.items():
        audit = report.get("audits", {}).get(audit_id, {})
        value = audit.get("numericValue")
        if value is None:
            failures.append(f"{label}: metric {audit_id} has no numeric value")
            continue
        status = "ok" if value <= ceiling else "FAIL"
        print(f"metric {audit_id:<26} {value:8.1f} {unit:<3} ceiling {ceiling:<6} {status}")
        if value > ceiling:
            failures.append(
                f"{label}: {audit_id} {value:.1f}{unit} exceeds the {ceiling}{unit} budget"
            )
    return failures


def main(argv: list[str]) -> int:
    if not argv:
        raise SystemExit("usage: lighthouse_budget.py <report.json> [label]")
    failures: list[str] = []
    for raw in argv:
        path = Path(raw)
        label = path.stem
        failures.extend(check(load(path), label))
    if failures:
        print("\nBudget failures:")
        for line in failures:
            print(f"- {line}")
        return 1
    print("\nLighthouse budgets met.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
