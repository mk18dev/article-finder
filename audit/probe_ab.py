"""Run six concurrent Crossref lookups through one checkout's http_util.

    python audit/probe_ab.py <checkout> audit/out/crossref-after.json

Both sides of a before/after comparison run on the same machine and network, so
a difference is not explained by one side being measured from a faster link.
"""

import json
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = sys.argv[1]
OUT = sys.argv[2]
sys.path.insert(0, ROOT)
from scripts import http_util

http_util.TIMEOUT = 8
http_util.RETRIES = 1

URL = (
    "https://api.crossref.org/works?query.bibliographic=Survey+%2B+hybrid+recommender"
    "+systems&rows=4&select=DOI&mailto=article-finder@example.org"
)


def hit(i):
    try:
        data = http_util.fetch_json(URL)
        return {"i": i, "ok": True, "rows": len(data.get("message", {}).get("items", [])) if isinstance(data, dict) else None}
    except Exception as exc:
        return {"i": i, "ok": False, "error": f"{type(exc).__name__}: {exc}"[:160]}


with ThreadPoolExecutor(max_workers=6) as pool:
    rows = list(pool.map(hit, range(6)))

summary = {
    "root": ROOT,
    "ok": sum(1 for row in rows if row["ok"]),
    "failed": sum(1 for row in rows if not row["ok"]),
    "rows": rows,
}
with open(OUT, "w", encoding="utf-8") as fh:
    json.dump(summary, fh, ensure_ascii=False, indent=2)
print(json.dumps(summary, ensure_ascii=False))
