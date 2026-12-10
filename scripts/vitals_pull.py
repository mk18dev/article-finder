#!/usr/bin/env python3
"""Turn a collector's stored requests into the JSON lines the summary reads.

The drain posts one ``{"event": "web_vitals", "metrics": {...}}`` body per
visit. A hosted collector keeps those bodies behind its own API; this pulls
them and prints one JSON line per record on stdout, so

    python scripts/vitals_pull.py --url "$COLLECTOR" | python scripts/vitals_summary.py -

works without a vendor dashboard and without giving the collector a schema it
does not have. The shape we accept is deliberately loose: a bare list, or a
dict with ``data``/``requests``/``items``, where each entry is either the body
string itself or an object with a ``content``/``body``/``message`` field.
"""
from __future__ import annotations

import argparse
import json
import sys
from typing import Any

try:  # imported as scripts.vitals_pull by the tests
    from scripts import http_util
except ImportError:  # run as `python scripts/vitals_pull.py`
    import http_util

BODY_FIELDS = ("content", "body", "message", "payload")


def _body_of(entry: Any) -> str | None:
    if isinstance(entry, str):
        return entry
    if isinstance(entry, dict):
        for field in BODY_FIELDS:
            value = entry.get(field)
            if isinstance(value, str) and value.strip():
                return value
            if isinstance(value, dict):
                return json.dumps(value, ensure_ascii=False)
    return None


def extract(payload: Any) -> list[str]:
    """Return the candidate record strings from a collector response."""
    if isinstance(payload, list):
        entries = payload
    elif isinstance(payload, dict):
        entries = None
        for field in ("data", "requests", "items", "records"):
            value = payload.get(field)
            if isinstance(value, list):
                entries = value
                break
        if entries is None:
            entries = [payload]
    else:
        entries = []
    bodies = (_body_of(entry) for entry in entries)
    return [body for body in bodies if body]


def _headers(pairs: list[str]) -> dict[str, str]:
    headers: dict[str, str] = {"Accept": "application/json"}
    for pair in pairs:
        name, _, value = pair.partition(":")
        if name.strip() and value.strip():
            headers[name.strip()] = value.strip()
    return headers


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="collector API that returns stored requests")
    parser.add_argument(
        "--header",
        action="append",
        default=[],
        metavar="NAME:VALUE",
        help="extra request header, e.g. 'Authorization: Bearer x'; repeatable",
    )
    args = parser.parse_args(argv)

    try:
        payload = http_util.fetch_json(args.url, headers=_headers(args.header))
    except Exception as exc:  # noqa: BLE001 - the caller only needs a clean exit
        print(f"vitals_pull: {exc}", file=sys.stderr)
        return 2

    lines = extract(payload)
    if not lines:
        print("vitals_pull: the collector returned no records", file=sys.stderr)
        return 1
    for line in lines:
        print(line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
