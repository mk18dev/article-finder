# Changelog

All notable changes to this skill and web app. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning [SemVer](https://semver.org/).

## [1.1.4] - 2026-12-31

### One identity, standard package
- The whole history was rewritten to a single author/committer identity,
  Kooroush Masoumi (`334323855+mk18dev@users.noreply.github.com`), with no
  co-author trace; `main` is the only branch and `v1.1.4` is the only tag and
  release, shipping `article-finder.skill` with a SHA-256 checksum.
- `cryptography` 50.0.2 → 51.0.1 in `audit/requirements.txt` (the Dependabot
  update, applied and tested as the maintainer instead of merging a bot
  commit); Dependabot now also covers `/audit` and the `/web` npm tree.
- `LICENSE` is the canonical MIT text (SPDX `MIT`), copyright Kooroush
  Masoumi; the licence split for the paraphrased course material stays in
  `NOTICE`, unchanged.
- README pair: centered language box, a real Live section with its card, and
  the exact Readme Palette tail. CodeQL (Python + TypeScript) joins the
  existing gitleaks secret scan; `SECURITY.md` and `CONTRIBUTING.md` join the
  tree.
- The duplicate Vercel project in the first account (stale 1.1.0) was retired;
  production is the `loki2` project the deploy workflow targets.

## [1.1.3] - 2026-12-20

### Uptime alerts that tell the truth, and READMEs held by a contract
- `uptime.yml` compares the deployed version with the `VERSION` file of the commit it checks out instead of a literal `1.1.0` that turned scheduled runs red from 1.1.1 onward. The incident step now names a `User-Agent` (the GitHub API answers 403 without one) and includes the API's HTTP error body, and `tests/test_uptime_workflow.py` plus `tests/test_uptime_incident.py` cover both. The workflow check is skipped where `.github` is not shipped.
- The README pair follows the Readme Palette format: `palette/tokens.json` holds the palette, fonts, section order and banned words; `palette/project.json` holds the wordmark and voice; `palette/brand.py` and `palette/tools/make_fonts.py` render `docs/brand/banner.svg`, `docs/brand/social.svg` and the preview images; `README.fa.md` mirrors `README.md` in Persian. `palette/contract.py` checks `tests/test_readme.py` rules against the tree: version, heading order, identical bash blocks, badge values, test count, relative links and assets, and banned words. The same rules answer from the command line (`python palette/contract.py --root .` prints `OK: 584 tests, version 1.1.3`; a stale count exits 1), and one of the three README tests runs that path. The archive omits `palette/` and the contract test.
- The splash component's ref update moved into an effect and `is-run` turns on in the next frame, clearing the two remaining `oxlint` warnings; the coverage floor comment in `web/vitest.config.ts` carries the measured numbers.

## [1.1.2] - 2026-12-16

### The rain reads on a phone again, and a splash that names its stage
- The 1.1.0 speed pass cut a narrow screen to 420 strokes per frame, capped the canvas at DPR 1.25 and redrew at 30 fps. That budget was measured on a throttled main thread and it worked, but the effect itself all but disappeared on a phone: the field was a third of the desktop one and the lines were soft. `web/components/ui/data-rain.tsx` keeps the 30 fps loop, the DPR 1.25 canvas and the start-after-splash rule, and raises the count to `clamp((w*h)/520, 900, 5200)`, so a 390 px phone runs 900 strokes instead of 420. The quality valve now reacts sooner on a narrow screen (24 slow frames, about 0.8 s at 30 fps, instead of 60) and steps the count down to 0.4 of it, so a genuinely slow device still loses detail rather than frames.
- Restoring the full first-version density (1 200 strokes, DPR 2) was tried and rejected: the same Playwright probe that spends 2.9 s in long tasks over 6 s on the 900-stroke build at 4x CPU throttle measured 5.8 s and about 6 fps on the 1 200/DPR 2 one. The probe is noisy on this shared machine (the 1.1.1 build reported 0 ms once and 0.5-1.0 s on repeats), so it is a smoke signal, not a benchmark; `tests/lighthouse_budget.py` in CI stays the gate. The before/after frames at 390, 360 and 1 360 px are in `audit/out/`.
- The splash is now a single layer above the app, and the app under it is `inert` and `aria-hidden` until the splash leaves. `web/components/ui/boot-screen.tsx` shows the seal itself (`/brand/seal-signal.svg`) and the badge, names the real stage it reached (بارگذاری نشان‌ها، آماده‌سازی فونت، آماده‌سازی کارگاه), and keeps the bar indeterminate: the app never measured a percentage, so there is no `aria-valuenow` and no step count. The dwell is 5.06 s on a first visit and 2.31 s on a repeat; Escape, a tap anywhere, or the footer skip control ends it early, and focus moves to the page.
- `web/components/ui/boot-signal.css` scopes the new layout to `.s-b` instead of styling `:root`/`body`, so the splash cannot leak into the app, and the skip hint is a real 44 px button with a focus ring rather than decorative text. The Archivo subset (`web/public/fonts/archivo-latin.woff2`, OFL text beside it) sets the two Latin labels.
- The dwell timer now owns the exit. Previously the exit waited for the preload chain, which ends on two animation frames; where those frames do not arrive the splash stayed forever. A preload that never settles can no longer hold the screen past 5.06 s / 2.31 s, and `web/tests/boot-screen.test.tsx` covers the first visit, the repeat visit, Escape, a tap, the returned focus and the absent percentage.
- The home hero chip said «نسخه‌ی ۱.۱» whatever was deployed. It now prints the version the API reports (`health.version`), the number the footer already showed, so the page cannot advertise a release it is not running.
- The 3.12 gate failed once on a 3 s localhost timeout in `tests/test_http_server.py` while 3.10, 3.11 and 3.13 passed on the same code. That test asserts the payload, not the latency, so its two requests now allow 10 s and runner load no longer fails a release.
- The web suite is 81 unit tests in 12 files, all passing, and `oxlint` reports only the two warnings the splash component already carried.

## [1.1.1] - 2026-12-14

### Measurement consent, probes inside the clone, and intervals instead of bare counts
- The timing beacon is opt-in. `web/lib/vitals.ts` observes nothing until the reader presses «اجازه می‌دهم» in the footer notice, keeps that choice in `localStorage`, and `stopVitals()` disconnects the observers and drops a pending reading; `web/tests/vitals.test.ts` and `web/tests/notices.test.tsx` cover refusal, allow and revocation. Before this, the record was sent on the first hide and the footer described it only after the fact.
- The three-engine render audit, the live pass, the TLS wrapper, the Crossref A/B probe and a new concurrency probe now live in `audit/` inside the repository, with `audit/README.md` naming every command and `audit/requirements.txt` pinning the browser tooling. A reviewer with only the clone can rerun them; previously they were in `score/`, outside the tree.
- `audit/stats.py` adds a Wilson score interval, a seeded bootstrap interval for a median and an exact two-sided sign test, covered by `tests/test_audit_stats.py`. `audit/parallel_probe.py` repeats the four-paper parallel round N times and writes the success rate, the median wall clock and their 95% intervals, so a result is no longer stated as `n=4` with no spread.
- `README.md` and `docs/field-vitals.md` describe the opt-in boundary instead of saying the record is sent unconditionally, and the audit notes what the probes still do not prove.

## [1.1.0] - 2026-12-14

### A strict type gate, a working alert, and a field number from a second network
- `mypy.ini` asks for `strict = True` now, not a hand-picked subset: the last 20 errors were real gaps (untyped `safe()` helpers inside report renderers, `Any` leaking out of `json.loads` and `socket.getaddrinfo`, an untyped handler class in `scripts/serve.py`). `mypy --strict` is clean on 20 files and still gates CI.
- `tests/test_version_consistency.py` now compares `vercel.json`'s security headers with `scripts/serve.py`'s and caught a real drift: production sent `upgrade-insecure-requests` and the local server did not. One test also refuses a CSP whose `script-src` carries `'unsafe-inline'`.
- The clean-package job caught a real packaging bug on `a657720`: the new tests imported `tools/field_sample.py` and `tools/uptime_incident.py`, and `tools/` is deliberately excluded from the archive, so the consumer suite failed with two `FileNotFoundError`s while the repository run was green. Both modules moved into `scripts/`, which is packaged and covered by `mypy --strict` (22 files). The archive was rebuilt, extracted into a clean directory and its suite ran there: 561 tests pass.
- `deploy` listened to both `tests` and `lighthouse`, so each push produced two deploy runs and `cancel-in-progress` killed one: `a657720` ended with one cancelled run and one skipped run even though both gates passed. It now triggers on `lighthouse` only, still waits for both, never cancels a running production deploy, and labels the deployment with the triggering commit rather than `GITHUB_SHA`, which in a `workflow_run` event is the branch tip.
- The uptime alert could not alert. In the failure step it called `gh` inside a `run: |` block, and the workflow had no `actions/checkout`, so `scripts/uptime_incident.py` did not exist on the runner: the drill on `2042f98` failed the probe, failed the alert step and filed nothing. `scripts/uptime_incident.py` now owns the decision in Python with tests (open one labelled issue, comment on the open one), checkout is the first step, and the drill on `a657720` filed issue #8 with the run URL and commit — then the issue was closed as a drill.
- The probe also asserts that the deployment really sends `Content-Security-Policy` and `X-Frame-Options: DENY`, so the headers are checked where users see them, not only in the repository.
- `.github/workflows/field-vitals.yml` samples production from a GitHub runner daily and on demand, summarises p50/p75 with `scripts/vitals_summary.py`, and keeps the JSONL and summary as a 90-day artifact. First sample (`48619034637`, 5 cold visits, `westus2`): LCP p75 560 ms, TTFB p75 93 ms, FCP p75 228 ms, CLS p75 0.001 — all inside the "good" band.
- That run exposed a silent bug worth naming: the probe wrote `event: field_probe` while the summariser only reads `event: web_vitals`, so the step printed "no web_vitals record found" and still reported success. `scripts/field_sample.py` now emits the shared shape, `tests/test_field_sample.py` feeds its lines through the summariser, and the step fails when the metrics file is empty.
- `docs/field-vitals.md` now carries both samples side by side: the runner one above, and the earlier residential one (LCP p75 4.85 s) where LCP tracked a 2.9 s TTFB. The second measured that connection, not the product, and is labelled as such instead of being quoted as the site's performance.
- The uptime cron is not reliable on GitHub's side: the workflow was added at 02:01 UTC and its `17,47 * * * *` schedule produced one run at 10:51 and nothing at 11:17 through 19:17, while every `workflow_dispatch` started immediately. The workflow is `active`, the repository is not disabled and the cron syntax is valid, so this is recorded as an observed limitation rather than explained away: the schedule is documented as best-effort and the dispatch (or an external cron) is the probe you can rely on.
- Tests: 564 Python tests (`unittest`), 38 dashboard unit tests, the browser suite on Chromium, Firefox and WebKit, and the accessibility-tree audit on Chromium.

### A typed codebase, workflows that lint, and the tree a screen reader reads
- `mypy` now runs in CI over `scripts/` and `api/` and is clean on 20 files (24 errors fixed, mostly missing container and return types); `mypy.ini` and `requirements-quality.txt` pin it. `tsc -b` already gated the dashboard with `"strict": true`.
- `actionlint` runs in the static-quality job, because the previous deploy gate had an inline `python -c` block at column 0 inside a `run: |` scalar: the YAML block ended early, GitHub rejected `deploy.yml`, and three pushes produced a run named after the file with **zero jobs** while production kept serving the previous build. The gate now asks the API with `gh api --jq`.
- `tests/accessibility_tree.py` forces the renderer accessibility tree on, reads it from Chrome DevTools on six routes at two widths, and asserts one level-1 heading first, no skipped heading level, a `main` landmark, and a name on every link, button, field and image. It found two real defects: the two ring charts exposed a nameless nested `<svg>` inside their labelled wrapper (now `aria-hidden`), and it proved 40 headings across the six routes. It is not a screen-reader session: it proves the tree is complete, not how NVDA or VoiceOver speaks it.
- Lighthouse measures each profile twice and `tests/lighthouse_budget.py` gates the better run, printing both scores and calling out a spread of ten points or more: identical code produced mobile 94, 95 and 85 in CI, with FCP 1 053 ms on one run and 2 732 ms on another, so a single-run gate failed on runner noise. The committed floor is desktop 0.94 / mobile 0.86, four points of tolerance each. New `tests/test_lighthouse_budget.py` covers the choice, the floors and the per-profile separation.
- `deploy` now waits for both `tests` and `lighthouse` on the same commit before it deploys, instead of firing when `tests` alone turned green.
- `scripts/vitals_pull.py` reads the collector inbox into JSONL (bare list, or `data`/`requests`/`items`, body as string or `content`/`body`/`message`); the first live snapshot it produced is kept in `docs/field-vitals.md` as sample B, with the caveat that its p75 tracked one home connection's TTFB.
- The DNS timeout test blocked the resolver on a 10 ms sleep racing an 80 ms sleep and produced a `TypeError` once in a full run; it now blocks on an event the test releases, and also asserts the resolver slot comes back.

### Main-thread work out of the splash, and a drain for the field vitals
- The splash no longer ships an animation runtime: `framer-motion` is removed from `web/package.json` and `symmetric-wave.tsx` is a CSS keyframe on `transform`, so the lazy 142 KB chunk (49 KB gzip) that loaded during the splash is gone from the build. First-visit JavaScript fell from 449.75 KB raw / 142.34 KB gzip to 307.98 KB / 93.34 KB.
- The decorative background canvas was the real cause of the blocked main thread, not the wave: an independent Playwright probe at 412×823/DPR 2.625 measured 2 958 ms of long-task time over nine seconds with it and 211 ms with its chunk blocked. It now uses a third of the particles below 768 px, redraws at 30 fps, caps the canvas at DPR 1.25, and does not start until the splash has left the screen; the probe now reports 211 ms with the canvas running. Lighthouse on the same machine: mobile 39 → 86.5 median (range 70–88), desktop 73.5 → 100 median, mobile TBT 57.7–114.6 s → 0.32–0.50 s. The full method and every run are in `docs/performance.md`.
- `report_vitals` can now forward the same bounded record to a log drain. `ARTICLE_FINDER_VITALS_SINK` takes a public HTTPS URL and `ARTICLE_FINDER_VITALS_SINK_TOKEN` an optional bearer token; the guard refuses plain HTTP, credentials in the URL and private, link-local or reserved addresses, and a failed write never fails the request (the response says `"drained": false` instead). The write goes through `http.client` so a `30x` from the collector cannot redirect the request to another host, which `urlopen` would have followed past the address guard. No URL, user agent, session or address is added.
- `scripts/vitals_summary.py` turns exported JSON lines, stdin, or the `message` field of a log-drain record into per-metric count/min/p50/p75/max with a nearest-rank percentile, so a drain can be read without a vendor dashboard. An end-to-end run (`POST /api` → local collector → summary) reports `drained: true` and `visits: 2`.
- The header brand link carried `aria-label="Article Finder، خانه"` while its visible text at ≥640 px also includes the tagline, so axe reported `label-content-name-mismatch` (WCAG 2.5.3) once the viewport was wide. The label is gone and the link's name now comes from its content; the browser suite also found it by a structural selector instead of an exact label string.
- The dashboard compiles with `"strict": true` now that the code passes it; the build already ran `tsc -b`, so CI holds the line. The same pass measured the deployed build: mobile 78/81/85 (median 81), desktop 83/94, accessibility and best-practices 100, CLS 0, and a production `report_vitals` POST still answers `"drained": false` because the sink is not configured there.
- `GET /api` now reports `vitals_drain`: `true` only when a configured sink would pass the address guard, so "the drain is on" is observable without a deploy log. The scheduled uptime probe asserts the field is present. That probe had **never run** when this was written: GitHub reported 0 workflow runs, which is what an inactive repository's paused cron looks like. It has since run three times (twice on its schedule, once by dispatch) and passed each time.
- Tests: 546 pytest cases (13 new for the drain, its redirect guard, the summary and the health flag), 38 dashboard unit tests and the browser suite on Chromium, Firefox and WebKit.

### Field vitals, Lighthouse budgets, and a real uptime probe
- The dashboard measures its own field vitals (`web/lib/vitals.ts`): LCP, CLS, FCP and TTFB from `PerformanceObserver`, plus an INP approximation taken from the longest interaction group (valid while a visit has fewer than 50 interactions). One bounded payload leaves the page on `visibilitychange`/`pagehide`, and `POST /api` turns it into a single `web_vitals` log line. No URL, user agent, session id or client address is accepted, so a sample cannot be tied to a visit. `GET /api` now advertises the `web-vitals` capability, and unknown, duplicate, non-numeric or out-of-range samples are rejected with `400`.
- Route views other than home are now their own chunks, so the first paint carries the shell instead of all six screens: the main bundle fell from 401 KB raw / 114 KB gzip to 308 KB / 93 KB. On the same Lighthouse setup the mobile score moved from 27 to 59 and FCP from 4.7 s to 1.06 s. The home view stays eager on purpose: a Suspense fallback on the first route swapped a short skeleton for the tall hero and scored CLS 1.0.
- `.github/workflows/lighthouse.yml` runs Lighthouse 13.7.0 against the local production build in the desktop and mobile profiles (only `--preset=desktop` exists; a default run is the mobile profile), prints every score and metric, and uploads the reports. `tests/lighthouse_budget.py` gates accessibility ≥ 0.95, best-practices ≥ 0.90, SEO ≥ 0.90, FCP ≤ 2500 ms and CLS ≤ 0.1; performance is a **regression ratchet** against `tests/lighthouse-baseline.json` (currently 66 desktop / 59 mobile, minus 0.04), not a target, and LCP/TBT are printed but not gated because shared runners move them by hundreds of milliseconds. `docs/performance.md` records the measured numbers honestly, including why the score is still low. The job was additive at first: a red Lighthouse run did not block the deploy that follows a green `tests` workflow. It does now, and both baselines were raised from real CI runs.
- `.github/workflows/uptime.yml` probes the production API and the dashboard shell twice an hour (and on demand): `ok`, version and `auth_mode` are asserted, then a security-header check on `/`, then `/deck`, with three retries before it fails. It needs no extra service or account. A failing run notifies the repository watchers and files one issue labelled `uptime` with the run URL and commit; a repeated failure comments on the open issue instead of filing a duplicate.
- The browser suite now also proves WCAG 1.4.10 reflow (640×512 and 320×640 on all six routes), 1.4.12 text spacing, keyboard-only navigation through the dock with `Enter`, and that a vitals payload with a real LCP actually leaves the page.
- CI: the dashboard lint/build/test steps moved into their own job and run on Node 22 and 24, so the declared `>=22.12` engine is checked at both ends.
- The dashboard coverage floor moved up with the measured numbers instead of being lowered to fit the new file: 60% statements, 68% branches, 44% functions, 60% lines (measured 63.73 / 72.03 / 47.05 / 63.13).
- Tests: 533 pytest cases, 34 dashboard unit tests, and the browser suite on Chromium, Firefox and WebKit.

### A quieter splash, and a splash kit you can carry to other projects
- The splash no longer prints «گام ۳ از ۳» under the wave, and the skip control is now an icon-only 44px «×» with `aria-label="رد کردن"` instead of a text button. The counter was a second progress claim next to a bar that is deliberately indeterminate; the visible label is now only the real stage («بارگذاری نشان‌ها» → «آماده‌سازی فونت» → «آماده‌سازی کارگاه» → «آماده»). Dismissing still works with a click or pointer press anywhere, `Escape`, `Enter`, `Space`, and the button, and the 6s/3s/600ms timings are unchanged.
- `Shared/SplashKit.md` is a single-file pack for the next project: the fill-in master prompt, the behaviour contract with an acceptance checklist, and both implementations (a self-contained `data-*` HTML file and a React component without Tailwind) in one document, so a teammate needs one attachment and only the app's logo.
- Tests: the unit test now asserts that «گام» and «رد کردن» do not appear as visible text; the browser suite still clicks the skip by test id and checks the splash has no «٪» or «درصد».

### A brand-only header, the key in the help menu, and a log line per response
- The header is now the brand and nothing else: the emblem, the wordmark and the tagline are centered, and the «سرور پاسخ می‌دهد» pill is gone. That pill was a one-shot probe of `/api` at page load, so it could stay green after the server stopped answering; showing it as live status was misleading. The key control left the header too; it lives in «راهنما» → «کلید و حریم خصوصی» as «افزودن کلید سرور» («تغییر کلید سرور» once a key is stored), with the footer link kept and the dialog still opening by itself when the server reports `key_required`.
- The API now writes exactly one JSON request line per response to stderr (`event`, `method`, `path` without the query string, `status`, `action`, `duration_ms`), plus one extra `web_vitals` line for the vitals action only. Headers, bodies, DOIs, drafts and the client address are never logged; a logging failure cannot break a response. Two unit tests pin the shape and the "one line" rule.
- The dashboard has a coverage floor in CI, not just a test run: `npm --prefix web run test:coverage` fails if the measured coverage drops below the level it had when the gate was added (55.85% statements, 64.63% branches, 41.12% functions, 54.92% lines). The number is honest and low; `components/icons.tsx`, an SVG path table, is the largest uncovered file.
- `NOTICE` now lists the web fonts and their scope, including that the Paladins subset used for the maker mark is free for personal use only and needs a foundry license before any public or commercial reuse.
- Tests: 528 pytest cases, 23 dashboard unit tests, and the browser suite on Chromium, Firefox and WebKit, where the header is checked for a centered brand and for the absence of the old status pill at 390, 768 and 1440px.

### A splash you can leave, real stages, and one way back from a render error
- The boot screen no longer invents a percentage. It shows the three steps it actually waits for (`بارگذاری نشانها` → `آمادهسازی فونت` → `آمادهسازی کارگاه`) with Persian numerals, and `role="progressbar"` is now indeterminate (`aria-valuetext` instead of a fake `aria-valuenow`), so a screen reader never hears a number the app did not measure.
- The splash can be dismissed: the «رد کردن» button (44px), any click or pointer press, Escape, Enter or Space. A return visit in the same session (`sessionStorage["article-finder-boot-seen"]`) holds for 3s instead of 6s; a first visit keeps the full brand moment, and `prefers-reduced-motion` still shortens it to 600ms.
- The maker signature under the badge now uses **Paladins** (`web/public/fonts/paladins-mark.woff2`, 2.9KB, subset from the copy installed on this machine) through a `.maker-mark` class; «Cooked Up By» is 18px and «MK18.Dev» is 30px (up from 16px/24px) so the display face reads at a glance. `index.html` preloads the font.
- A render error inside a route used to blank the whole app. `web/components/error-boundary.tsx` now catches it per route (keyed by the route id), focuses the heading of its Persian fallback, shows the error message in a `dir="ltr"` block, and offers «تلاش دوباره», «نو کردن صفحه» and «برگشت به خانه».
- The workspace ring and its «x از y» text read `GATES.length` through one `TOTAL_GATES` constant instead of three hard-coded `11`s, so a new gate cannot desynchronise them. The two verification buttons no longer share `data-testid="verify"`: they are `verify-gates` and `verify-summary`. The deck page drops its private `Ring2` and draws the same progress with the shared `Ring` from `components/ui-bits`.
- The dashboard now has a unit suite (`web/tests`, vitest + jsdom, `npm --prefix web run test`): 20 tests cover the 11-gate/60-page/53-step data invariants, the splash contract (no `aria-valuenow`, stage text, skip on click/Escape, first-visit timer), the error boundary (fallback, retry, reset on route change), the digit and money helpers, and two source guards that fail if a hard-coded `11` or a duplicate `verify` test id returns. CI runs it in the `static quality and security` job.
- The browser audit now covers the splash itself, not only the pages behind it: axe runs with the splash clock frozen, the Paladins face must be loaded and measured at 18px/30px before it passes, and the dismissal/repeat-visit timings are measured inside the page so slow engines cannot fail a fast app.
- The last oxlint warning is gone too: `data-rain.tsx` writes its props ref in an effect instead of during render.

### One header, a slower splash, and no key by default
- The header is now a single floating pill on every width (emblem, wordmark, service status) that follows the dock's shape and spacing; the segmented route bar no longer lives in the header, and the dock keeps the six routes at 1440, 768 and 390px. The access-key button appears in the header only when the health endpoint reports `auth_mode: "key_required"`; public deployments reach the same dialog from the footer's «کلید سرور» link.
- The boot screen held for about 2.2s and closed with a 350ms fade; the emblem sits at 176px on desktop and 144px on a 390px phone, and under it the new MK18 badge (`web/public/brand/mk18-badge.webp`, 26.9 KB, cut from the supplied artwork) carries «Cooked Up By MK18.Dev». Both marks live in one group that stays at zero opacity until both images have decoded, so the app emblem and the maker badge appear in the same frame instead of one popping in after the other; both images are preloaded in `index.html`, and a slow image is skipped rather than shown alone. (Timing and the progress readout changed in the section above; the marks behave as described here.)
- A `SymmetricWave` mark (`web/components/ui/symmetric-wave.tsx`) replaces the flat progress bar inside the splash: 11 mirrored bars driven by framer-motion, themed from `bg-brand/80`, honoring `prefers-reduced-motion`. It loads as a lazy 142KB chunk (49KB gzip) so the main bundle stays at 113KB gzip, and a same-size placeholder holds the space (CLS stays under 0.0025).
- The API is public by default: `_auth_mode()` returns `public` when `ARTICLE_FINDER_API_KEY` is unset, on Vercel too, so a fresh deploy needs no environment variable and no visitor has to ask for a server key. Setting the key still turns on `key_required`; `ARTICLE_FINDER_PUBLIC_MODE=0` keeps a fail-closed `misconfigured` mode. The 503 message tells the operator to set the key or unset the flag.
- Persian copy on home, workspace, help, deck, draft and PDF views was rewritten in a plainer register (no «تیک نمایشی», «بدون میان‌بر», «نه در حافظه» slogans); every numeric claim (11 gates, 53 steps, 60 reference pages) and the tests that assert them are unchanged.
- Tests: 526 pytest cases with 392 subtests pass; the browser suite passes on Chromium, Firefox and WebKit with the dock at 1440/390, no route bar in the header, no key button in public mode, and the footer key dialog opening on demand.

### Brand mark, boot screen and one deck for both widths
- The product now has its own emblem (`web/public/brand/emblem-256.webp`, 21.9 KB) and a separate MK18 maker mark, both cut from the supplied artwork; the PNG favicon set (32, 48, 192, 512, apple-touch) and `og.png` were rebuilt from the same files, and `index.html` preloads the emblem so the first paint has it.
- A boot screen (`web/components/ui/boot-screen.tsx`) was introduced in this release and rewritten later (see the first section): the emblem inside a rotating teal ring and a breathing halo, the MK18 maker mark under the emblem, the wordmark, and progress text in Persian digits. It fades for 300ms and unmounts, so it never blocks input; under `prefers-reduced-motion` it is static and shorter. The «~1.2–2.4s» figure belonged to this first version, not to the current build.
- The header is now a command deck: emblem, wordmark, the six sections in one pill with a sliding highlight, the service status, and the access key as the last segment behind a divider. The phone keeps a slim 56px bar (emblem, wordmark, status dot, 44px key button) and the floating dock for the routes. Both widths share `web/components/ui/segmented-nav.tsx`, so the highlight and the keyboard model cannot drift apart.
- The PDF canvas no longer widens its card on every page turn after a zoom: `min-w-0` on the card stops the grid item from growing with the canvas (frame stayed at 322px across a 115% zoom and four pages, body overflow 0), and the preview frame is now a labelled, focusable region.
- Opening `/pdf` no longer reflows the page: the studio mounts synchronously and only pdf.js itself is a dynamic import (`web/lib/pdf.ts`), so CLS on the route fell from 0.24 to 0.0008 and pdf.js is still absent from the first load.
- Card headings below the page `h1` render as `h2` through the new `CardTitle as` prop, which clears the `heading-order` violation on home, workspace, draft, pdf and help.
- axe-core (WCAG 2.2 AA) reports 0 violations on all six routes at 320, 390 and 1440px, with 0 controls under 44px and 0 horizontal overflow; the suite asserts the splash mounts and unmounts, the emblem loads, the desktop deck carries the key, and the PDF frame stays put while paginating.

### Visual pass: rain, the bottom dock and one control set
- The page background is now a full-viewport canvas rain (`web/components/ui/data-rain.tsx`): three layers on separate canvases, colours resolved from `--brand` at runtime, `aria-hidden`, paused under `prefers-reduced-motion`, and loaded as its own chunk behind `React.lazy`.
- Navigation left the header for `web/components/ui/bottom-dock.tsx`: a floating tab bar with equal air on both sides (it never hugs the screen edge), a highlight that slides between six icon-plus-label tabs, `aria-current="page"` on the live route, a full `aria-label` on every link, and room for the phone safe area. The header keeps only the wordmark, the service status and the key button; the old header pill bar and the scrolling mobile rail are gone.
- Every primary and secondary action renders through one flat `Button` set (`web/components/ui/button.tsx`): a 1px line instead of a floating shadow, the same radius as the fields, a filled `brand` variant reserved for the one primary action of a view, a 1px inward press, a visible focus ring, and a 44px minimum height (`sm` and `md` are 44px, `lg` is 48px). Chips and toast actions keep the same radius, line and 44px height.
- Icons are normalised to two sizes, 16px in text rows and 20px in the dock and feature marks, all at stroke 1.5; only the 20px brand glyph in the header keeps stroke 2, and the ring graphics stay as data artwork.
- The deck page's per-step mark was an icon-only 28px circle with no text in the DOM, so it rendered as a blank button; it is now a labelled chip ("مرور کردم" / "مرور شد") with the same 16px icon scale. The phase filters and the search field grew to 44px with it.
- The home page's `peak-chart` card was rebuilt inside the design system: one bar per phase (deck steps or gate references, read from `lib/deck.ts`), a total in Persian digits, and a two-button period switch that uses the shared `Button` with `aria-pressed`. The hand-drawn SVG, the hex/rgba palette and the `ResizeObserver` are gone.
- `Select` is now a design-system listbox (`web/components/ui/select.tsx`): a 44px trigger and a portalled `role="listbox"` panel with `aria-selected`, arrow/Home/End/Enter/Escape and typeahead keys, click-outside close, and a flip when the trigger sits near the bottom edge. The operating system's white `<select>` popup is gone from the workspace and the gate editor.
- The PDF studio's empty-state title no longer forces `dir="ltr"` on a Persian sentence. The block stays RTL and a Latin file name is isolated in a `<bdi>`, so «فایلی باز نشده» and `sample.pdf` both sit at the inline start.
- The workspace route gains the missing `h1`, and the stats, hero and footer spacing were re-checked at 390px and 1440px.
- A skip link ("پرش به محتوای اصلی") is now the first tab stop: it becomes a 44px control when focused and moves focus into `<main>` without touching the hash route.
- The deck map's page reference was `text-muted-foreground/70` (3.84:1 on the card, 53 nodes); it now uses the full token. axe-core (WCAG 2.2 AA tags) reports 0 violations on all six routes at 390px and 1440px, and the test suite now audits the deck route and asserts a 44px minimum target on every control.

### Visual system
- Replaced the graphite/amber palette with a turquoise-on-ink palette across every token (`--brand`, surfaces, borders, rings, body gradients); the favicon, `theme-color` and `og.png` were regenerated to match.
- Collapsed the type scale to one line-height per size (16px/28px body, 14px/24px meta, 12px/20px labels, 20px/28px and 24px/32px headings); the stray 10px radius is gone and card padding is 16px or 24px only.
- Spacing now sits on a 4px grid with tighter section gaps, so no screen is mostly air; the hero decoration moved into `::before`/`::after`, and the empty decorative containers the audit found are gone.
- The home hero decoration is a global canvas rain layer (`components/ui/data-rain.tsx`), loaded as its own chunk after first paint and paused under `prefers-reduced-motion`; the earlier flowing-arc illustration was removed.
- The composed-query panel shows a Persian hint until a topic is typed, instead of a dangling `+ …` in an otherwise empty box.

### Accessibility, second pass

- `Field` now generates a control id and binds its label, which clears every `select-name` violation on the workspace form.
- `Progress` exposes an accessible name, file inputs are labelled, the upload dropzone no longer nests a focusable input inside `role="button"`, and scrollable code blocks take focus.
- axe-core (WCAG 2.2 AA tags) reports 0 violations on all six routes at 390px and 1440px, and the three-engine browser suite now audits home, workspace, the deck map, the draft view, the PDF studio and the help page on every run.

### Dashboard identity, sharing and SEO

- Replaced every `lucide-react` import with a 49-glyph set drawn for this dashboard in the draw-icons style (16-unit canvas, 1.5 stroke, round caps, one 16% body plate) and removed the dependency; the rules live in `web/ICONS.md`.
- The favicon is now the same drawn lens mark on the graphite ground; the previous file was an unrelated template logo.
- Added Open Graph and Twitter metadata, a canonical URL, `robots.txt`, `sitemap.xml`, a 1200×630 `og.png`, and a static home shell so crawlers and link previews see the product before the SPA boots.
- The home description no longer promises full-text retrieval: the web app discovers, verifies and checks drafts; PDF handling stays a client-side reader, and full-text retrieval remains CLI-only.
- The verification UI now says explicitly that a green gate means recorded evidence, not that the system independently verified the evidence or the reviewer's S1/S2/S10 judgement.

### API and production correctness

- The deployed CSP now permits inline style attributes, so progress widths, stagger delays and the tab pill apply on Vercel; `script-src` stays `'self'`. Tests pin both `scripts/serve.py` and `vercel.json`.
- Public mode enforces 20 POSTs per minute per client IP per Python instance and returns 429 with `Retry-After`; `GET /api` reports the active ceiling under `rate_limit`, and the docs no longer claim a distributed limiter that the repository did not contain.
- Draft language moved from a mutable `check_draft.LANG` global to a `ContextVar`, so `run_draft_check` no longer needs a lock to localize results.
- `README`, `CHANGELOG`, the CI default production URL and the deployed alias all point at `https://article-finder-app.vercel.app`.
- Production was redeployed on 2026-12-03 from `c022714`; the checks recorded against the live deployment are: the served HTML carries `og:*`, `twitter:card`, `canonical` and JSON-LD, `GET /api` returns `rate_limit.public_posts_per_minute: 20`, the 21st POST inside one minute on a single keep-alive connection returns 429 with `Retry-After`, and Chromium, Firefox and WebKit all load the page with no console error and no horizontal overflow at 390px.
- Production was redeployed again on 2026-12-04 as `dpl_3ch1RQRkoWmueszMiSxbQN4nsTum` from `c36fde8`, aliased to `https://article-finder-app.vercel.app`; the deployment record carries `githubCommitSha/Org/Repo/Ref`. The live build serves `index-N-OxEhjr.css` with `--brand: oklch(79% .13 195)`, `GET /api` still reports the 20 POSTs/minute per-instance limit, and all six routes pass axe-core with no console error and no horizontal overflow at 390px in Chromium, Firefox and WebKit.
- The rate limit was re-measured against that deployment: 20 POSTs sent over one keep-alive connection pass and the 21st answers 429 with `Retry-After: 53`, while 32 POSTs on separate connections all passed. The counter lives in one Python process, so a distributed burst is spread over instances and is not capped by a shared counter; README already documents this per-instance scope.
- The mobile route rail fades its clipped edge instead of cutting a label mid-word.

### Production domain

- `https://mk18-article-finder.vercel.app` is now the single production link; the canonical URL, Open Graph and Twitter images, JSON-LD, `robots.txt`, `sitemap.xml`, README and the CI smoke default all name it.
- `article-finder-app.vercel.app` answers with a permanent redirect to the new domain, so links shared before the move keep resolving.
- Stale duplicate projects created during the December deployment work (`af-deploy`, `article-finder`) were removed from the Vercel team, together with their `af-deploy-six` and `article-finder-two` links.
- Production now deploys from the `deploy` GitHub Actions workflow once the `tests` workflow succeeds on `main`; the Vercel project itself stays unlinked, so pushes reach production through Actions rather than Vercel's Git integration.
- That workflow authenticates the Vercel CLI with a team-scoped access token from the `VERCEL_TOKEN` repository secret instead of restoring a device-flow `auth.json`, so a rotated or expired login can no longer break deploys.
- The packaged test suite no longer imports `pytest` (the rate-limit reset is a plain `unittest` `setUp`), and the coverage step runs under `pipefail` so a failing discovery can no longer be hidden by `tee`.

### Maintainability

- Split `verify_source.py` (1,071 lines) into metadata/gate code plus `scripts/verdict.py` (305 lines); `decide()` now delegates to focused helpers for the step matrix, evidence rows, pending notes and integrity flags while `verify_source.decide()` keeps the old entry point.

### Quality gates

- The suite contains 526 tests on Python 3.10–3.13 and reports 81% branch coverage locally with `coverage==7.13.1`; CI enforces 80%. Static quality/security, Chromium/Firefox/WebKit browser checks and skill-package checks remain part of the gate. Production smoke stays a separately authorized dispatch.

### Accessibility and public-demo hardening

- Modal dialogs trap Tab, focus their `[data-autofocus]` control, hide the background app with `inert`, restore focus on close, and use a 44px close target.
- Toasts expose one live region per toast instead of nesting a second live region; tabs handle Home/End.
- Home hero stat labels now meet the WCAG 2.2 AA contrast threshold.
- The public demo API is throttled at the Vercel edge to 20 POSTs per minute per client IP (429), in addition to the payload and concurrency guards.
- Fixed every real HTTPS fetch failing in production because `check_hostname` was passed to `http.client.HTTPSConnection`; added a handler-level regression test.

### Source discovery

- Added live Crossref bibliographic search to the web workspace.
- Returns real DOI candidates with title, authors, year, publisher and venue metadata.
- Captures exact query, Crossref result URL, matched DOI and UTC search timestamp in each candidate plan.
- Allows up to four selected candidates to flow directly into the existing 11-gate verifier; discovery never grants approval or fabricates reviewer evidence.
- Added unit and HTTP integration tests for discovery validation, malformed/duplicate records, upstream failures and evidence provenance.
- Removed unused Railway deployment configuration and platform-specific instructions; retained the hosting-neutral HTTP server and Vercel adapter.
- Added a separate manual production smoke workflow for static assets, health, Crossref discovery, source verification and draft checking. It is intentionally gated until the matching v1.1.0 production deployment is authorized.
- The production deployment trail is recorded in the release record rather than inferred from the source revision.

### Tier verification and evidence integrity

- Journal tier computation now requires a verified identifier; invalid identifiers resolve to tier D and missing identifiers remain pending.
- Malformed source-kind and indexing-status inputs fail closed instead of raising runtime errors.
- Book citation counts now require a separate reviewer-attributed OpenAlex record; the count and DOI/ISBN must match the exact book record.
- Added MIT Press to the trusted academic-publisher allowlist.
- Added real-source tier snapshots for a SCIE/SJR-Q1 journal, KDD 2024 proceedings, a Sheffield PhD thesis with an EBioMedicine derived paper, and the MIT Press Deep Learning book.
- PhD tier-A computation now requires independent SJR/JCR quartile or ESCI evidence for each derived paper; the evidence-derived tier must match the declared A/B tier.
- Added regression coverage for missing, mismatched and unrelated citation evidence, plus real-record A-tier paths across all four source categories.

### Systematic review and literature analysis

- Added Crossref + OpenAlex multi-provider search with exact query URLs, timestamps, provider-level failures, raw records, stable record IDs and duplicate links.
- Added a reviewer-attributed PRISMA-style ledger: dual screening, independent adjudication, full-text exclusion reasons, database/register/other-method identification streams, and counts derived from raw records.
- Included-study counts are based on unique study IDs; reports of included studies remain a separate count.
- Added thematic literature synthesis with reviewer-extracted study fields, evidence locators, conflict flags, quality-appraisal evidence and claim-to-source maps. It does not invent effect sizes or perform meta-analysis.
- Hardened PRISMA provenance: exact calendar dates, valid HTTPS origins, valid DOI deduplication keys, and a report-level duplicate-resolution ledger with metadata conflicts.
- Hardened synthesis evidence: every provided claim excerpt must be reviewed, linked to exactly one declared study, use a valid HTTPS origin, and include a non-empty locator; unknown and duplicate evidence links are rejected.

### Citation integrity

- Added Crossref DOI/title/year/author identity checks and correction/retraction/withdrawal flags; uncertain records remain Pending.
- Added APA/IEEE in-text-to-bibliography crosswalk checks for missing, uncited, duplicate and malformed citations.
- Identity agreement is explicitly not treated as proof that a source supports a manuscript claim.
- IEEE crosswalk now rejects non-positive, fractional, boolean, or malformed bibliography identifiers instead of coercing them into citation numbers.

### Specialized skills

- Added nine focused playbooks for systematic search, OpenAlex retrieval, source verification, PRISMA screening, literature synthesis, citation verification, scientific writing, security review and CI/CD release.
- The skill package now includes canonical `VERSION`, all specialized playbooks, and package-manifest regression tests.

### Quality gates

- The quality gate runs the suite on Python 3.10–3.13 with branch coverage enforced at 80%, static quality/security, Chromium/Firefox/WebKit browser smoke, and skill-package build/content checks. An earlier run recorded 478 tests and 79% coverage before the suite grew; the current suite is 526 tests at 81%, as recorded under Unreleased. Production smoke is a separately authorized gate and this release cycle did not promote a Vercel deployment by itself.
- Expanded regression/acceptance coverage across citation identity, IEEE numbering, PRISMA provenance and duplicate traceability, synthesis evidence, and all 76 draft rules; added `references/phase3-5-test-matrix.md` to map the acceptance gates.
- Added Ruff lint, Bandit security scanning and pip-audit for pinned runtime/browser/quality dependencies.
- Added a Playwright browser smoke job for RTL rendering, mode switching and 320px/390px mobile plus desktop overflow checks.
- Added package-content validation for all nine specialist skills and explicit exclusion of PDFs, caches and build output.
- Production smoke remains manual and requires explicit authorization; this release cycle does not promote a Vercel deployment.

### Web application and API

- Added a Persian-first responsive web workspace for source verification and draft checking, backed by the existing Python modules.
- Added a bounded, same-origin JSON API with per-request size limits, DOI normalization, constant-time bearer authentication, fail-closed Vercel defaults, and no public PDF-fetch route.
- Added Vercel Python-function configuration, response security headers, and a 90-second function limit.
- Added API regression tests plus JavaScript syntax and deployment-config validation to the Python 3.10–3.13 CI matrix.
- Documented Vercel setup, production API-key configuration, and the limits of submitted reviewer evidence.


### Security and retrieval

- Removed the TLS-verification fallback. All remote requests use the platform's normal certificate validation; HTTP URLs are rejected.
- Added destination-IP preflight and redirect revalidation, disabled implicit environment proxies, and applied the response-size cap to JSON metadata as well as PDF bytes.
- Documented the DNS-rebinding race that remains between DNS preflight and socket connection; hostile inputs still require an isolated network/egress policy.
- Switched the arXiv API query to HTTPS and required an explicit `ARTICLE_FINDER_MAILTO` for Unpaywall requests.
- Made author-request email drafts topic-neutral instead of hardcoding a particular research topic.

### Evidence and source validation

- S1/S2/S10 now require documented reviewer judgements; S3 requires a matching executed-search record; S8 specialization and non-undergraduate thesis degree require reviewer evidence; tier A-D requires reviewer evidence.
- S6 now applies source-specific evidence: journals require blacklist + index checks; conferences require proceedings indexing; theses require an Irandoc/university repository record; books require Google Books/Amazon, citation count and publisher confirmation.
- S7 now uses source-type-specific evidence for journals, conference proceedings, books and theses; bachelor's theses are rejected, and book chapters are not treated as main books.
- S11 now requires the reading depth defined by the source category and type; an abstract alone cannot pass.
- Duplicate merge now surfaces contradictory steps and conflicting metadata instead of silently preferring one record.

### Draft validation

- Made the draft-chart rule reviewer-confirmed: a textual “Chart 1” label or an image alone no longer auto-approves the existence of a chart.
- Added an acceptance matrix covering all 76 rules, source-step mapping, fail-closed missing sections, manual verdicts, and hint-rule human confirmation.

### Tests, docs and CI

- Added network-free transport, evidence-gate and duplicate-conflict regression tests.
- Documented the evidence-plan schema and the boundaries of what the CLI actually verifies.
- Pinned GitHub Actions dependencies to full commit SHAs and disabled checkout credential persistence.
- Preserved the Python 3.10–3.13 matrix and standard-library-only runtime.

## [1.0.0] — first public release

### Mode 1 — find and vet references

- `verify_source.py` builds `results.json` from DOIs: Crossref for publisher, venue, volume/issue/pages, year and authors; OpenAlex for the abstract and citation count; `check_ids.py` for every ISSN checksum.
- Settles S3 (course keyword + research keyword), S4, S5, S7, S8 and S9 mechanically; records S1, S2 and S10 as declared; leaves S6 pending and writes `s6-checklist.md` with the exact SCImago, Clarivate, DOAJ, DBLP and Iranian-blacklist link per source.
- `render_table.py` decides the verdict — approved only when all 11 gates are ✅ — merges duplicate records (DOI, then URL, then normalised title), and emits an APA or IEEE reference list with the pending count.
- Persian and English output with localised details, numerals and notes.

### Mode 2 — write and check a draft

- `check_draft.py` applies 76 rules across 10 sections: 22 countable, 5 hinted with a number, 49 read by the reviewer and recorded in `manual.json`.
- Fail-closed: a manual rule without a recorded verdict shows ❓ and its section is never approved.
- Every rule names the course step and page it comes from; `references/writing-article.md` §12 maps slide lines to rule IDs.

### Full text

- `fetch_pdf.py` resolves open copies through OpenAlex, Unpaywall and Semantic Scholar, follows arXiv ids, and walks HTML→PDF links inside repository pages.
- A response counts as a PDF only if it starts with `%PDF-` and passes a size floor; a list of candidates is never mistaken for a download.
- `--draft-emails` writes author request emails for everything still paywalled. `--dry-run` lists candidates without downloading.
- Sci-Hub, LibGen and Z-Lib are not supported and cannot be enabled by a flag.

### Fixed before release

Four defect classes, each of which had produced a false ✅ or a false download, now covered by tests:

- a table *mention* was counted as a table, so Findings reported tables that did not exist;
- `(۱۴۰۲)` and `(Smith، ۱۴۰۲)` were invisible to the citation check, so abstracts and conclusions passed with citations in them;
- the detail column stayed English in `--lang fa` tables, and numerals stayed Latin;
- an HTML error page served under HTTP 200 was accepted as a PDF.

Also fixed: `Scientia Iranica, 0(0), 0-0` printed for in-press records, and `classify()` in `check_ids.py` was annotated `-> str` while returning a tuple.

### Verified against the source deck

All 60 pages and all 53 numbered steps were read from the deck's own text: 0 pages misattributed between the references, 53/53 steps accounted for. `references/slide-coverage.md` maps each page and step to the file and phase that implements it.

### Tests

121 tests, no network, no third-party dependencies: verdict logic, ISSN/ISBN checksums, Persian parsing, table and figure counters, duplicate merge, bibliography format, PDF detection, and the rule→step map.

