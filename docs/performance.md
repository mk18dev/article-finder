# Measured performance

The dashboard has no server rendering, so a visitor's first paint waits for the
JavaScript to download, parse and execute. Every number below was measured on
the same machine, minutes apart, against a production build served by
`python -m scripts.serve`: Lighthouse 13.8.0, Chrome headless (new), three runs
per profile unless stated, and the median is quoted with the full range. A
shared machine moves these numbers, so the range matters more than the median.

## What changed in this pass

| Change | Why it matters |
|---|---|
| The wave lost its animation library | A lazy 142 KB chunk (49 KB gzip) of animation runtime loaded during the splash and ran a spring loop on the main thread. It is now a CSS keyframe on `transform`, handled by the compositor. The chunk is gone from the build. |
| The background canvas got a budget | The decorative «data rain» drew ~1 200 particles × 18 strokes per frame on a phone at device pixel ratio 2.6, at 60 fps. That was **94 % of all main-thread blocking**, measured independently. It now uses a third of the particles below 768 px, 30 fps, a 1.25 DPR cap, and it does not start until the splash has left the screen. |
| The splash no longer pays for motion twice | The canvas stayed live behind an opaque, full-screen splash for six seconds. It now waits. |

The first-visit JavaScript fell from 449.75 KB raw / 142.34 KB gzip to
307.98 KB / 93.34 KB: the shell chunk is unchanged (308 KB / 93 KB) and the
animation chunk is gone.

## Lighthouse

Mobile is the default profile (4× CPU throttle, slow 4G). Desktop is
`--preset=desktop`.

| Profile | Before | After | Before FCP / LCP / TBT / SI | After FCP / LCP / TBT / SI |
|---|---|---|---|---|
| Mobile | 35, 39, 39 (median 39) | 70, 86, 87, 88 (median 86.5) | 1.5–2.1 s / 5.7–7.3 s / 57.7–114.6 s / 9.1–10.1 s | 1.1–1.3 s / 1.1–4.7 s / 0.32–0.50 s / 2.0–2.7 s |
| Desktop | 56, 91 (median 73.5) | 98, 100, 100 (median 100) | 0.6–1.4 s / 1.4–1.7 s / 0.10–0.74 s | 0.3–0.4 s / 0.7–0.8 s / 0.01–0.08 s |

Mobile LCP is the unstable one: the splash is the largest paint on a first
visit and it holds for six seconds, so a run that samples during the hold and a
run that samples after it disagree by seconds. That instability is a product
decision (the brand moment), not a rendering bug.

## Independent probe instead of a single score

Because the score swings, the long-task total was measured directly with
Playwright at 412×823, DPR 2.625, over nine seconds after load: **2 958 ms of
blocking time with the canvas, 211 ms with the canvas chunk blocked**. After the
budget change the same probe reports 211 ms with the canvas running. That is the
whole difference, attributed to one component rather than inferred from a score.

## Measured against production, not only locally

The numbers above are local: a production build on an idle machine. They say
what the code can do, not what a visitor gets. After the deploy of commit
`4a02e37`, the same Lighthouse run was repeated against
`https://mk18-article-finder.vercel.app` with the network in the loop:

| Profile | Runs | Performance | FCP | LCP | TBT | Accessibility / best-practices / SEO |
|---|---|---|---|---|---|---|
| Mobile (default) | 3 | 78, 81, 85 (median 81) | 1.4–1.5 s | 2.1–2.6 s | 0.26–0.44 s | 100 / 100 / 92–100 |
| Desktop | 2 | 83, 94 | 0.3–1.3 s | 0.3–1.3 s | 0 ms | 100 / 100 / 100 |

The gap between 86.5 locally and 81 in production is the network and Vercel's
edge, not a regression: TBT stays under half a second and CLS is 0 in every
run. Mobile run 1 is the only run that reported SEO 92; the other two reported
100 with the same route-level metadata, so it is a sampling artefact until it
reproduces.

The field drain is connected. `ARTICLE_FINDER_VITALS_SINK` is set on the
Vercel project, `GET /api` reports `"vitals_drain": true`, and
`docs/field-vitals.md` holds two samples. The one to trust is the runner sample:
5 cold visits from a GitHub runner measured LCP p75 560 ms, TTFB p75 93 ms,
CLS p75 0.001 — all inside the "good" Core Web Vitals band. The earlier
residential sample (LCP p75 4.85 s) tracked its own TTFB of 2.9 s, so it measured
that network path, not the product. Neither is organic traffic: no real-user p75
or INP distribution exists yet.

## What is gated and what is not

`tests/lighthouse_budget.py` fails on:

- accessibility ≥ 0.95, best-practices ≥ 0.90, SEO ≥ 0.90
- FCP ≤ 2500 ms, CLS ≤ 0.1
- performance no lower than the committed baseline minus 0.04
  (`tests/lighthouse-baseline.json`: desktop 0.94, mobile 0.86, so the ratchets
  are 90 and 82)

The floors are set from CI runs, not from this machine: desktop measured 1.00
twice, mobile 0.94 (`06577fd`), 0.95 (`ef4a5cd`) and **0.85** (`bcf583c`) with
the same code, where FCP moved from 1 053 ms to 2 732 ms. That spread is the
runner, not the build. The workflow therefore measures each profile twice and
the gate takes the better of the two, printing both scores and calling out a
spread of ten points or more. A regression lowers both runs; a busy runner
lowers one.

## What is still wrong

- No server rendering: FCP is still "chunk downloaded and evaluated". On a
  throttled phone the shell costs ~0.8 s of script evaluation
  (`bootup-time`).
- The mobile score varies by ~18 points between identical runs.
- The background canvas is decorative work on the main thread; on a low-end
  phone it still costs more than it gives.
- The splash holds 6 s on a first visit by design (3 s on a repeat visit).
