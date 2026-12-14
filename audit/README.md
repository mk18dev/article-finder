# Web probes

The dashboard is checked by `tests/browser_smoke.py` and `tests/accessibility_tree.py`
in CI. Those cover routes, axe-core, reflow, text spacing, target size and the
accessibility tree. This folder holds the measurements CI cannot run on every
commit because they need a real browser session, a live host or both.

Every script writes JSON under `audit/out/` (ignored by git). A report is only
evidence when the JSON, the screenshot and the printed interval are kept
together.

## Requirements

```bash
python -m pip install -r audit/requirements.txt
python -m playwright install chromium firefox webkit
```

`Pillow` measures the rendered stroke colour of the outcome marks; `cryptography`
builds the throwaway certificate for the local TLS server WebKit needs.

## Three-engine render audit

```bash
PORT=8018 ARTICLE_FINDER_PUBLIC_MODE=1 python -m scripts.serve
python audit/ui_audit.py http://127.0.0.1:8018
python audit/ui_audit.py http://127.0.0.1:8018 webkit
```

It drives `web/dist` through the home, workshop, results and gate screens with
three papers open, measures sideways scroll at 320/360/390/1360 px, the rendered
contrast of each outcome mark against its background, whether the marks stay
distinct without hue, the gate explanation text, the timing notice and console
errors. API calls are fixtures, so it measures the bundle, not Crossref.

WebKit rewrites every request to HTTPS because `scripts/serve.py` sends
`Content-Security-Policy: upgrade-insecure-requests` (correct in production). Use
the TLS wrapper for the WebKit pass:

```bash
python audit/serve_tls.py 8443
python audit/ui_audit.py https://127.0.0.1:8443 webkit
```

## The same audit against a deployed host

```bash
python audit/ui_audit_live.py https://mk18-article-finder.vercel.app
```

The page and its assets come from the host named on the command line; the API is
still answered by fixtures. That separates "the shipped bundle renders correctly"
from "the network from this machine reaches the host", which is measured below.

## Four-paper concurrency with intervals

`score/production-flow.json` recorded one round of four parallel posts: n=4 with
no interval. This repeats the round through the UI and reports a Wilson 95%
interval for the success rate, a bootstrap 95% interval for the median round
time, and per-paper topic matching so a cross-contaminated answer is visible.

```bash
python audit/parallel_probe.py http://127.0.0.1:8018 --rounds 12
python audit/parallel_probe.py https://mk18-article-finder.vercel.app --rounds 20
python audit/parallel_probe.py https://mk18-article-finder.vercel.app \
  --rounds 12 --before-file audit/out/parallel-before.json
```

With `--before-file` and equal round counts it adds an exact two-sided sign test
over the paired outcomes. At six or twelve pairs a large improvement still has a
wide p-value; the interval is reported rather than a claim.

## Network A/B

`probe_ab.py` runs six concurrent Crossref requests through `scripts.http_util`
for a checkout path, so a before/after comparison runs under the same network:

```bash
python audit/probe_ab.py <checkout> audit/out/crossref-before.json
```

## What these probes do not prove

- The render audit is headless Chromium/Firefox/WebKit on one machine, not a
  screen-reader session; `tests/accessibility_tree.py` is the tree check.
- The live pass measures one network path. A blocked or throttled path to the
  host is a property of this machine, and is reported as such.
- The concurrency probe counts round completion and topic matching. It does not
  measure a competitor, and it does not turn a small n into a significant p.
