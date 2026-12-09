# Measured performance

The dashboard has no server rendering, so a visitor's first paint waits for the
JavaScript chunk to download, parse and execute. Until this pass that chunk held
all six views (401 KB raw / 114 KB gzip). Route views other than home are now
separate chunks, so the shell carries 308 KB raw / 93 KB gzip.

## What Lighthouse measured

Production build served locally (`python -m scripts.serve`), Lighthouse 13.7.0,
Playwright Chromium 1255, `--headless=new`, one run per profile. Values move
between runs; treat them as the current order of magnitude, not a specification.

| Profile | Performance | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|
| Desktop (`--preset=desktop`) | 66 | 361 ms | 832 ms | 1876 ms | 0.00 | 1840 ms |
| Mobile (default, 4× CPU + slow 4G) | 59 | 1058 ms | 3754 ms | 2947 ms | 0.00 | 3597 ms |

Before the chunk split, the same measurement gave mobile performance 27, FCP
4717 ms and LCP 8217 ms; the desktop score was 65.

Accessibility, best-practices and SEO scored 100 in both profiles.

## What is gated and what is not

`tests/lighthouse_budget.py` fails on:

- accessibility ≥ 0.95, best-practices ≥ 0.90, SEO ≥ 0.90
- FCP ≤ 2500 ms, CLS ≤ 0.1
- performance no lower than the committed baseline minus 0.04
  (`tests/lighthouse-baseline.json`)

Performance is a **regression ratchet, not a target**. A score in the sixties and
fifties is not good enough to advertise, and the gate does not pretend it is: it
only proves the number did not get worse. LCP and TBT are printed on every run
but not gated, because a shared runner moves them by hundreds of milliseconds
between identical builds.

## Why performance is still low

- The app has no server rendering: FCP equals "chunk downloaded and evaluated".
  On a throttled phone the shell chunk alone costs ~1.7 s of script evaluation
  (Lighthouse `bootup-time`).
- `framer-motion` is in the critical path: the splash and the route transitions
  need it before the first screen settles.
- The splash holds 6 s on a first visit by design (3 s on a repeat visit). It
  does not delay FCP, but it delays what a visitor perceives as "the app".

Removing framer-motion from the shell, or rendering the first screen on the
server, is the next real improvement; neither is done.
