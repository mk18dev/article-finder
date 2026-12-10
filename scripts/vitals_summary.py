#!/usr/bin/env python3
"""Summarise field Core Web Vitals from structured `web_vitals` log lines.

Usage:
    python3 scripts/vitals_summary.py [FILE] [--json]

`FILE` is one JSON object per line, exactly what the API writes to stderr or
what a log drain stores. Without a file the lines are read from stdin, so a
pipe works:

    vercel logs --json | python3 scripts/vitals_summary.py

A Vercel log drain wraps the record, so a line whose `message` field holds the
JSON record is unwrapped too. Nothing is invented: the tool prints only the
metrics it actually saw, with the sample count for each.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from typing import Any

METRIC_ORDER = ("LCP", "INP", "CLS", "FCP", "TTFB")


def _record(line: str) -> dict[str, Any] | None:
    """Return the metrics record on one line, or None if it is not one."""
    line = line.strip()
    if not line:
        return None
    try:
        value = json.loads(line)
    except json.JSONDecodeError:
        return None
    if not isinstance(value, dict):
        return None
    if value.get("event") != "web_vitals" and isinstance(value.get("message"), str):
        try:
            value = json.loads(value["message"])
        except json.JSONDecodeError:
            return None
    if not isinstance(value, dict) or value.get("event") != "web_vitals":
        return None
    metrics = value.get("metrics")
    if not isinstance(metrics, dict):
        return None
    return metrics


def _percentile(sorted_values: list[float], fraction: float) -> float:
    """Nearest-rank percentile: the smallest value at or above the rank."""
    rank = max(1, math.ceil(fraction * len(sorted_values)))
    return sorted_values[rank - 1]


def summarise(lines: list[str]) -> dict[str, Any]:
    samples: dict[str, list[float]] = {}
    visits = 0
    for line in lines:
        metrics = _record(line)
        if metrics is None:
            continue
        visits += 1
        for name, value in metrics.items():
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                continue
            if not math.isfinite(value) or value < 0:
                continue
            samples.setdefault(name, []).append(float(value))

    summary: dict[str, Any] = {}
    for name in METRIC_ORDER + tuple(sorted(set(samples) - set(METRIC_ORDER))):
        values = sorted(samples.get(name, []))
        if not values:
            continue
        summary[name] = {
            "count": len(values),
            "p50": round(_percentile(values, 0.5), 3),
            "p75": round(_percentile(values, 0.75), 3),
            "min": round(values[0], 3),
            "max": round(values[-1], 3),
        }
    return {"visits": visits, "metrics": summary}


def render_text(result: dict[str, Any]) -> str:
    if not result["visits"]:
        return "no web_vitals record found"
    lines = [f"visits: {result['visits']}"]
    header = f"{'metric':<6} {'n':>4} {'p50':>9} {'p75':>9} {'min':>9} {'max':>9}"
    lines.append(header)
    for name, stats in result["metrics"].items():
        lines.append(
            f"{name:<6} {stats['count']:>4} {stats['p50']:>9} "
            f"{stats['p75']:>9} {stats['min']:>9} {stats['max']:>9}"
        )
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("file", nargs="?", help="JSON-lines file; stdin when omitted")
    parser.add_argument("--json", action="store_true", help="print the summary as JSON")
    args = parser.parse_args(argv)

    if args.file:
        with open(args.file, encoding="utf-8") as handle:
            lines = handle.readlines()
    else:
        lines = sys.stdin.readlines()
    result = summarise(lines)
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print(render_text(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
