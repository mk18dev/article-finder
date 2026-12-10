# Field vitals (production)

This is the first snapshot from the **live** deployment, not from Lighthouse.
The dashboard measures itself (`web/lib/vitals.ts`), sends one bounded record on
`pagehide`, `POST /api` logs it and forwards it to the collector named in
`ARTICLE_FINDER_VITALS_SINK`. Production reports `"vitals_drain": true`.

## Snapshot

- Date: 2026-12-10 (UTC), deployment `bd90ab1`
- Collector: a free `webhook.site` inbox — no account, stores the request body
- Sample: **6 visits** of `https://mk18-article-finder.vercel.app/` from a
  headless Chrome (390×844, DPR 2) on one residential connection, cold cache
- Build: `assets/index-CbeOYLK3.js` (307.96 KB raw / 93.33 KB gzip)

| Metric | n | p50 | p75 | min | max |
|---|---:|---:|---:|---:|---:|
| LCP | 6 | 2 424 ms | 4 852 ms | 2 252 ms | 5 100 ms |
| FCP | 6 | 2 424 ms | 4 400 ms | 1 868 ms | 4 852 ms |
| TTFB | 6 | 1 424 ms | 2 869 ms | 1 226 ms | 3 955 ms |
| CLS | 6 | 0 | 0 | 0 | 0 |

## What these numbers say

- CLS is 0 in every visit, so the layout is stable after the splash.
- TTFB is the problem, not the JavaScript: two of the six visits waited 2.9 s
  and 4.0 s for the first byte, and LCP tracked TTFB almost exactly
  (LCP − TTFB = 700–1 100 ms). The function is cold-started on the first hit
  after a quiet period, which is what a serverless deployment looks like when
  traffic is sparse.
- These are **not organic visitors**: six sequential headless visits from one
  IP, so the p75 is a starting point, not a claim about users. The value of
  the number is that the pipeline is real; it will move as traffic arrives.

## How to read it again

```bash
python -m scripts.vitals_pull --url "https://webhook.site/token/<id>/requests" \
  | python scripts/vitals_summary.py -
```

`vitals_pull.py` accepts a bare list, or a dict with `data`/`requests`/`items`,
where each entry is a body string or an object with `content`/`body`/`message`.
The summary uses a nearest-rank percentile and prints `--json` on request.

The free inbox keeps requests for a limited time and is readable by anyone who
has the URL. That is acceptable here because the record carries no URL, user
agent, session or address — only metric names and values. Swap the collector by
running the `vitals-setup` workflow with a different `sink` input.
