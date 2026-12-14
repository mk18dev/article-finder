# Field vitals (production)

These are measurements of the **live** deployment, not Lighthouse. The dashboard
measures itself (`web/lib/vitals.ts`), sends one bounded record on `pagehide`
after the reader allows it in the footer notice, `POST /api` logs it and forwards
it to the collector named in `ARTICLE_FINDER_VITALS_SINK`. Consent is stored in
`localStorage` and starts off; revoking it stops the observers and drops a
pending reading. Production reports `"vitals_drain": true`.

Two samples exist, from two networks. They disagree by an order of magnitude,
and the disagreement is the most useful thing in this document.

## Sample A — GitHub runner (the one to trust)

- Date: 2026-12-10 18:41 UTC, commit `a657720`, workflow run `48619034637`,
  artifact `field-vitals-48619034637` (retained 90 days)
- Runner: `ubuntu-26.04`, region `westus2` (Azure), headless Chromium
- Method: `scripts/field_sample.py`, 5 cold visits of `/` at 390×844 DPR 2,
  LCP/CLS from `PerformanceObserver`, FCP from paint entries, TTFB from
  navigation timing, 6.5 s settle per visit
- Summarised by `scripts/vitals_summary.py` (nearest-rank percentile)

| Metric | n | p50 | p75 | min | max | CWV threshold |
|---|---:|---:|---:|---:|---:|---|
| LCP | 5 | 544 ms | 560 ms | 156 ms | 712 ms | good ≤ 2 500 ms |
| FCP | 5 | 196 ms | 228 ms | 156 ms | 560 ms | — |
| TTFB | 5 | 91 ms | 93 ms | 83 ms | 141 ms | good ≤ 800 ms |
| CLS | 5 | 0.001 | 0.001 | 0.001 | 0.003 | good ≤ 0.1 |

Every metric is inside the "good" band, and the spread is small (LCP 156–712 ms),
so this is not a lucky single run.

## Sample B — one residential connection (network-bound)

- Date: 2026-12-10, deployment `bd90ab1`
- Method: 6 sequential cold visits from a headless Chrome on one home
  connection, collected through the `webhook.site` inbox

| Metric | n | p50 | p75 | min | max |
|---|---:|---:|---:|---:|---:|
| LCP | 6 | 2 424 ms | 4 852 ms | 2 252 ms | 5 100 ms |
| FCP | 6 | 2 424 ms | 4 400 ms | 1 868 ms | 4 852 ms |
| TTFB | 6 | 1 424 ms | 2 869 ms | 1 226 ms | 3 955 ms |
| CLS | 6 | 0 | 0 | 0 | 0 |

## Why the two differ

TTFB explains all of it. In sample B the first byte took 1.2–4.0 s and LCP
tracked TTFB within 700–1 100 ms; in sample A TTFB is 83–141 ms and LCP is
156–712 ms. The same bundle, the same function, a different path to the edge.

That means sample B measured the link between this laptop and Vercel, not the
product. Publishing it as "the site's LCP is 4.85 s" would have been a false
claim, and it was corrected the moment a second network produced a number.

CLS is effectively zero in both samples: the layout does not move after the
splash.

## What these numbers still do not prove

- **Not organic users.** Both samples are headless Chromium on a fast network,
  five or six visits, one region. There is no p75 over real visitors and no INP
  distribution. The workflow makes the runner sample repeatable, not
  representative.
- **No slow-device profile.** The mobile viewport is emulated; CPU throttling is
  not applied here (Lighthouse covers that separately, see `docs/performance.md`).
- **One region.** `westus2` is close to the deployment's edge. A visitor far from
  it will see a larger TTFB; that is a CDN question, not a bundle question.

## How to read it again

The workflow samples production from a runner daily and on demand, and archives
the JSONL and the summary for 90 days:

```bash
gh workflow run field-vitals.yml -f visits=5
```

The collector inbox is optional and already expired once; the workflow treats a
dead collector as a warning, because the runner measurement above does not depend
on it. To read the inbox directly:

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
