<p align="center">
  <img src="docs/brand/banner.svg" alt="Article Finder - هیچ منبعی بی‌شاهد تأیید نمی‌شود">
</p>

<div dir="ltr">

<div align="center" dir="ltr">

# Article Finder

**هیچ منبعی بی‌شاهد تأیید نمی‌شود** · *A verification-first research skill for AI agents*

<p align="center" dir="ltr"><img src="docs/brand/lang-en-active.svg" alt="English"> <a href="README.fa.md"><img src="docs/brand/lang-fa.svg" alt="فارسی"></a></p>

![tests](https://img.shields.io/badge/tests-584-23D4D4?style=flat-square)
![version](https://img.shields.io/badge/version-1.1.4-23D4D4?style=flat-square)
![live](https://img.shields.io/badge/live-online-23D4D4?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-8C9B9F?style=flat-square)

</div>

**Release 1.1.4** — one contributor identity across the whole history, canonical MIT license, CodeQL beside the secret scan, `cryptography` 51.0.1, and a live section with its own card.

## 📊 Status

| | | |
|---|---|---|
| 📦 Version | `1.1.4`, the value in [`VERSION`](VERSION) | one number |
| 🧪 Tests | 584 tests, all green | one command |
| 🐍 Runtime | Python 3.10+ with one pinned runtime dependency, `defusedxml` | one dependency |
| ⚡ Entry point | `python3 scripts/verify_source.py plan.json -o results.json` | one command |
| 📥 Input | DOI candidates, a search record, reviewer evidence and a draft; the hosted API never exposes PDF fetching | local CLI or public API |

📌 **What is not claimed here:** an approved row is not a judgement of scientific quality, and missing or contradictory evidence stays pending instead of being inferred.

## 🌐 Live

[![mk18-article-finder.vercel.app](docs/brand/live.svg)](https://mk18-article-finder.vercel.app)

🌐 **Live** · [mk18-article-finder.vercel.app](https://mk18-article-finder.vercel.app) · the dashboard and public API, deployed from `main` by the `deploy` workflow after `tests` and `lighthouse` pass for the same commit.

`GET /api` answers with the running version, its capabilities and its auth mode; the uptime probe compares that version with [`VERSION`](VERSION) on a schedule and opens one incident issue when production drifts. The API is public by default with per-instance rate limits — set `ARTICLE_FINDER_API_KEY` for private mode.

## 🧭 What it is

<p align="center">
  <img src="docs/brand/about.png" alt="Article Finder dashboard on a phone: version chip, 11 gates, 53 steps, 60 pages">
</p>

Article Finder is a verification-first research skill for AI agents. It finds and vets sources for a paper, then checks a draft section by section — and it refuses to tick a box it cannot prove.

Most "find me references" prompting produces confident fiction. This skill inverts that: a source needs a search record, a resolved DOI, source-type-specific identifiers and documented review evidence. Missing or contradictory evidence stays **pending**, never approved. The scripts decide the verdict; the model cannot approve itself.

- 🧩 **Pieces** — `SKILL.md` and nine specialized playbooks in `skills/`, the rule set in `references/`, the scripts in `scripts/`, the React dashboard in `web/`, and the browser probes in `audit/`.
- 🔁 **Loop** — discover candidate sources, collect reviewer evidence for the 11 gates, decide the verdict with scripts, check a draft against 76 writing rules, audit citation identity, reconcile PRISMA counts and synthesize the evidence matrix.
- 🚫 **Refusal** — it never contacts Sci-Hub, LibGen or Z-Lib, and no flag enables them; missing or contradictory evidence stays pending.

```
$ python3 scripts/render_table.py results.json --lang en
**Summary:** 0 approved · 8 pending · 2 rejected (Tier cut-off: B)
```

Zero approved is a normal, honest result. Read the next section for why.

## ⚙ How it works

### Workflows

| Workflow | Input | Output |
|---|---|---|
| Discover sources | Course keyword + research topic | Crossref/OpenAlex CLI results with DOI and query provenance; web UI offers Crossref discovery |
| Verify sources | DOI + evidence plan | 11-gate checklist and APA/IEEE references |
| Verify citations | Bibliography + manuscript text + APA/IEEE style | Crossref identity/update audit and in-text/reference crosswalk |
| Check a draft | Article draft | Section-by-section report against 76 writing rules |
| Systematic/scoping review | Protocol + database search log + screening counts | Validated PRISMA-style counts, flow diagram, evidence matrix and thematic synthesis |

Discovery returns candidates, never approvals. Reviewer evidence remains pending until documented. PRISMA counts are derived from the supplied search log and screening ledger; the tool refuses inconsistent arithmetic and never invents screening decisions.

### Four modes

| | Mode 1 — find and vet | Mode 2 — check a draft | Mode 3 — systematic/scoping review | Mode 4 — citation identity audit |
|---|---|---|---|---|
| Input | Research topic and DOI candidates | Draft with one heading per section | Protocol, exact searches, and screening ledger | Bibliography with DOI/title/year/author |
| Output | 11-gate source checklist + APA/IEEE bibliography | 76-rule section report + fix list + citation crosswalk | Database/register/other-method search audit, reconciled counts, Mermaid flow, evidence matrix | Identity match, mismatch, correction/retraction flags + APA/IEEE crosswalk |
| Command | `search_databases.py` → `verify_source.py` → `render_table.py` | `check_draft.py` + `citation_crosswalk.py` | `prisma_review.py` + `synthesize_literature.py` | `verify_citations.py` + `citation_crosswalk.py` |

### The 11 gates (Mode 1)

| # | Gate | Decided by |
|---|---|---|
| S1 | Area | reviewer judgement with a source URL and note |
| S2 | Subject | reviewer judgement with a source URL and note |
| S3 | Keyword | executed query, result URL, matching DOI and timestamp |
| S4 | Source type | Crossref type; thesis degree is explicit and undergraduate is rejected |
| S5 | Publisher / venue | Crossref publisher for journals/conferences; evidenced judgement for books/theses |
| S6 | Source credibility | Journals: blacklist + index; conferences: proceedings index; theses: Irandoc/university repository; books: Google Books/Amazon + citations + publisher evidence |
| S7 | Identifiers | journal ISSN + volume/issue; conference edition/venue; book ISBN; thesis repository record |
| S8 | Specialization & year | explicit specialization boolean + evidence URL/note + category-specific year rule |
| S9 | Computed tier ≥ cut-off | A/B/C/D is computed from source-specific evidence; SJR/JCR quartile, publisher, specialization, derived papers or book citations are validated; a declared/computed mismatch fails |
| S10 | Category | reviewer judgement with a source URL and note |
| S11 | Extraction | evidence of required reading: abstract/intro/conclusion, chapters 1–2, or full text |

**S6 remains evidence-driven.** A verified blacklist hit from MSRT, MOHME or IAU rejects the source. Otherwise, S6 stays pending until the plan contains all three reviewer-attributed ISSN checks (with current list version, exact locator and timestamp) and at least one verified index record. ImpactFactor is a secondary aggregator, not an authority. OpenAlex's DOAJ flag or a publisher name alone is not proof of Scopus/WoS/ISC/DBLP membership. The generated checklist gives the reviewer the pages to inspect.

### What the tables look like

```
### Pending: needs your verification

| # | Article | Type | Tier | Category | 1 | 2 | 3 | ... | 11 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | [Placeholder Survey](https://doi.org/10.1000/x) (2024) | Journal | A | Concept | ❓ | ❓ | ❓ | ... | ❓ |

**Summary:** 0 approved · 1 pending · 0 rejected (Tier cut-off: B)
```

Mode 1 and Mode 2 output examples live in [`references/output-example.md`](references/output-example.md). Mode 1's fixtures are explicitly placeholders and never demonstrate an approved source. The complete evidence-record schema is in [`references/evidence-records.md`](references/evidence-records.md).

### Downloading full text

`fetch_pdf.py` asks OpenAlex, Unpaywall and Semantic Scholar, resolves arXiv ids, follows HTML→PDF links inside repository pages, and accepts a response as a PDF only if it starts with `%PDF-` and passes a size floor — because publishers answer with HTML error pages under HTTP 200.

When a paper is not open, the report names the licensed route and `--draft-emails` writes a ready-to-send request to the corresponding author.

**Transport safeguards:** remote fetches require HTTPS, normal TLS certificate verification, all-address public-IP validation, connection-time IP pinning with original-host TLS SNI, redirect revalidation, ambient-proxy isolation, bounded timeout/retries and an 80 MiB response cap. Retrieval reports record provider, source URL, final URL, UTC time and outcome for each attempt. Content-Type is diagnostic only; the `%PDF-` signature and size floor determine whether a response is accepted. The ImpactFactor site is a secondary blacklist aggregator only; S6 requires reviewer-attributed checks against official MSRT, MOHME and IAU sources.

**It never touches Sci-Hub, LibGen or Z-Lib, and no flag enables them.** Those hosts redistribute copyrighted papers without permission, and a copy from them can be a stale or retracted version. If you need a paywalled paper: publisher page, Google Scholar's PDF links, your library, or the author's inbox.

### Tracing every rule to the course slide

`SKILL.md` and the `references/` files paraphrase a 60-page course deck (53 numbered steps). Every rule the checker applies names the step and page it comes from, and [`references/slide-coverage.md`](references/slide-coverage.md) maps all 60 pages and all 53 steps to the file and phase that implements each one.

```
| ID | Rule                   | Result | Detail                    | Step      |
| T1 | 8-15 words             | ✅     | 8 words (slide: 8-15)     | 34 (p41)  |
| A11| No tables, refs...     | ❌     | found: in-text reference  | 37 (p44)  |
```

### Web app and API

The Persian-first dashboard is a React + Vite + TypeScript app in `web/`, built on the VibeFarsi design system with a turquoise-on-ink dark palette: RTL, self-hosted Vazirmatn, one type scale (16px body, one line-height per size) and motion that respects `prefers-reduced-motion`. The home hero carries an animated arc field that loads in its own chunk, so it never delays first paint. It exposes source discovery, step-by-step 11-gate source verification, draft checking, the 53-step deck map, and an in-browser PDF studio. Systematic/scoping review, citation identity audit and full-text retrieval remain CLI-only.

The splash is a brand moment, not a gate: it prints the three steps it actually waits for (marks, fonts, workspace), never a made-up percentage, and it leaves on a click, the «رد کردن» button or Escape. A return visit in the same session skips the long hold. Each route renders inside an error boundary, so one broken view shows a Persian retry panel instead of a blank page. `npm --prefix web run test` runs the vitest unit suite.

- `GET /` serves the built dashboard from `web/dist`.
- `GET /api` reports API health, supported actions, the active public POST limit, and `vitals_drain`, which is `true` only when a configured sink would pass the address guard; it also reports the `version` the deployment runs, which the home hero chip and footer print.
- `POST /api` accepts `discover_sources`, `verify_sources`, `check_draft` or `report_vitals` and returns structured JSON plus Markdown. `report_vitals` stores a bounded LCP/CLS/INP/FCP/TTFB sample as one `web_vitals` log line and accepts no URL, user agent, session or client address, so a sample cannot be tied to a visit. With `ARTICLE_FINDER_VITALS_SINK` set, the same record is forwarded to that HTTPS collector and the response says `"drained": true`; the write is best-effort and can never fail the request.
- `discover_sources` performs a real Crossref bibliographic search and records the exact query URL, matched DOI and UTC timestamp. It returns candidates, never approvals.
- `verify_sources` accepts the bounded per-gate evidence records the dashboard collects (`judgements`, `blacklist_checks`, `indexing_evidence`, type-specific evidence and tier fields); the server revalidates every field and `verify_source.decide()` still decides the verdict; the report-shaping half lives in `scripts/verdict.py` so metadata retrieval and gate rules stay legible.
- `scripts/web_api.py` contains the bounded API and delegates to the existing verification/checking modules.
- `scripts/serve.py` is a standard-library HTTP server for local use and self-managed hosting. It serves the SPA with immutable asset caching, falls back to `index.html` for deep links, and routes `/api` to the API handler.
- `api/index.py` and `vercel.json` provide the Vercel function adapter and build.
- The hosted API never exposes `fetch_pdf.py`; arbitrary PDF fetching remains a local CLI workflow, not a public URL-fetch endpoint. The PDF studio renders a file the reader already has, entirely in the browser.

### API boundaries

The API accepts at most four source records or discovery candidates per request and a draft of at most 180,000 characters. Cross-origin browser POSTs and CORS preflight are rejected; no CORS access is granted. POSTs are JSON-only and limited to 512 KiB. Malformed JSON/shape errors return 400, semantic payload validation returns 422, authentication failures return 401, oversized bodies return 413, and unsupported media types return 415. In public mode the API answers at most 20 POSTs per minute per client IP with 429 and a `Retry-After` header; the counter lives in one Python process, so it is a per-instance ceiling, not a global quota (a Vercel firewall rule can add a global layer). Each Python process also caps simultaneous POST processing at eight requests and rejects excess work with HTTP 503; this is a local resource guard, not a cross-instance quota. Error bodies carry a machine-readable `code` beside the Persian `error` text — `busy`, `rate`, `misconfigured`, `auth`, `validation` or `server` — so the dashboard can say "the server is busy" instead of opening the access-key dialog for a full queue, and a Crossref 429 becomes a retryable busy answer rather than a misleading "metadata unavailable". Missing or unverified research evidence remains pending; the service does not claim that a reviewer attestation or an indexing record is true merely because it was submitted. Remote metadata requests use bounded timeouts and retries. The API runs public by default: with no `ARTICLE_FINDER_API_KEY` it answers without an access key, on Vercel too, so a fresh deploy needs no setup. Setting `ARTICLE_FINDER_API_KEY` turns the deployment private: the browser then sends that Article Finder access key only for the current request and does not persist it, and it is not an LLM/provider key. Set the same value as a Sensitive Production environment variable in Vercel if you want the private mode. Setting `ARTICLE_FINDER_PUBLIC_MODE=0` without a key makes the server answer 503 instead of serving anonymous traffic (fail-closed); leave it unset for the public default. The health endpoint reports the active auth mode. For field vitals that outlive the platform log, add `ARTICLE_FINDER_VITALS_SINK` (public HTTPS URL, optional `ARTICLE_FINDER_VITALS_SINK_TOKEN`) as a Production environment variable; without it the samples stay in stderr only and the API reports `"drained": false`.

### The README pair and brand assets

The two pages follow the Readme Palette format and are checked against the tree, not against memory. [`palette/tokens.json`](palette/tokens.json) holds the palette, fonts, section order and banned words; [`palette/project.json`](palette/project.json) holds the name, wordmark and voice; [`palette/brand.py`](palette/brand.py) renders [`docs/brand/banner.svg`](docs/brand/banner.svg), [`docs/brand/social.svg`](docs/brand/social.svg) and their preview PNGs; [`palette/contract.py`](palette/contract.py) checks the version against `VERSION`, the test count against `tests/test_*.py`, the heading order and shell-block parity of both pages, every relative link and asset, the badge values and the banned words. [`tests/test_readme.py`](tests/test_readme.py) runs that contract and proves a stale count is reported.

```bash
python palette/tools/make_fonts.py --root .
python palette/brand.py --root .
```

### Repository layout

```text
SKILL.md              the main workflow an agent follows
VERSION               canonical release version
README.md             the English README; README.fa.md is its Persian mirror
palette/              Readme Palette tokens, project voice, fonts, renderer and contract
docs/brand/           generated banner.svg, social.svg, about.png and hero.jpg
skills/               nine specialized research and engineering playbooks
references/           the rule set, gates, rubric, reading rules, verification map
scripts/              search_databases · verify_source · verdict · verify_citations · citation_crosswalk · prisma_review · synthesize_literature · render_table · fetch_pdf · check_draft · check_ids · web_api · vitals_summary · vitals_pull · http_util
tests/                regression tests for every script and the README contract
examples/             fixtures whose real output the docs show
web/                  React + Vite dashboard (components, lib, views, dist)
docs/                 design and performance notes (docs/performance.md, docs/field-vitals.md)
api/index.py          Vercel function entry point
tools/pack_skill.py   builds dist/article-finder.skill
```

### Packaging

```bash
python3 tools/pack_skill.py      # -> dist/article-finder.skill
```

The archive holds `SKILL.md`, `VERSION`, nine specialized `skills/` playbooks, `references/`, `scripts/`, `tests/` and `examples/` — drop it into a skills directory as-is. The packaging tests and the README contract test are left out of the archive because the archive omits `tools/` and `palette/`. The React dashboard is not packaged: only `web/package.json` rides along as version metadata, and the dashboard is built separately with `npm --prefix web run build`.

## ⚡ Quickstart

Requires **Python 3.10+** and one pinned runtime dependency: `defusedxml` for safe parsing of untrusted arXiv Atom feeds. Browser and static-analysis dependencies are isolated to CI.

```bash
python3 -m pip install -r requirements.txt
```

```bash
# 1. Record each DOI you actually found and its review evidence.
#    The complete schema is documented in references/evidence-records.md.
cat > plan.json <<'JSON'
[
  {
    "doi": "10.3233/IDA-163209",
    "category": "concept",
    "tier": "B",
    "keyword": "Survey + hybrid recommender systems",
    "area": "data science",
    "subject": "hybrid recommender systems",
    "specialized": true
  }
]
JSON

# 2. Add real search, reading, tier, judgement, blacklist and index evidence
#    before expecting any of those gates to pass.
python3 scripts/verify_source.py plan.json -o results.json --s6 s6-checklist.md

# 3. Render the verdicts and the reference list
python3 scripts/render_table.py results.json --lang en --evidence --bibliography apa
python3 scripts/render_table.py results.json --lang fa     # Persian table, Persian numerals

# 4. Optional: configure a real contact address for Unpaywall.
export ARTICLE_FINDER_MAILTO="you@example.org"
python3 scripts/fetch_pdf.py results.json --out pdfs --report pdf-report.md --draft-emails emails.md

# 5. Check a draft against the writing rules
python3 scripts/check_draft.py draft.md --lang en
python3 scripts/check_draft.py draft.md --lang fa --manual manual.json
```

### Systematic review, evidence synthesis and citation audit

```bash
python3 scripts/prisma_review.py examples/prisma-review.json --format report
python3 scripts/synthesize_literature.py examples/literature-evidence.json --format markdown
python3 scripts/verify_citations.py examples/citations.json --format markdown
python3 scripts/citation_crosswalk.py manuscript.txt references.json --style APA
```

The PRISMA, literature and citation fixtures are explicitly placeholders. For a real review, copy `raw_records` (not only deduplicated `records`) from each completed search into the ledger. Each screening decision needs reviewer ID and timezone-aware timestamp; dual-review disagreements need adjudication, while single-reviewer work needs a stated justification. Counts are calculated from that record ledger. Placeholder output is not research evidence.

### Local development

```bash
python -m pip install -r requirements.txt
npm --prefix web ci
npm --prefix web run build
npm --prefix web run test
python -m unittest discover -s tests -t tests -v
python -m scripts.serve
```

For dashboard work use two terminals: `npm --prefix web run dev` (Vite proxies `/api` to `127.0.0.1:8000`) and `python -m scripts.serve`. The local web/API is available at `http://127.0.0.1:8000/` (or the configured `PORT`). Vercel deployment configuration is maintained in `vercel.json`. Production deploys are automated: the `deploy` workflow is triggered by the `lighthouse` run, then requires that both `tests` and `lighthouse` passed for the same commit, authenticates the Vercel CLI with the `VERCEL_TOKEN` repository secret and runs `vercel deploy --prod`. The Vercel project itself is still not linked to GitHub (`vercel git connect` answers `You need to add a Login Connection to your GitHub account first`), so pushes reach production through GitHub Actions rather than Vercel's own Git integration. The stored token is an access token scoped to the `loki2` team; if it is revoked, create a new one under Account Settings → Tokens and replace the secret. A manual `vercel deploy --prod` still works from a signed-in machine.

The current production demo is `https://mk18-article-finder.vercel.app`, pinned to the commit named in its deployment record. It runs without an access key, because the API is public by default; the request caps, rejection rules and per-instance public limit of 20 POSTs per minute per IP above still apply. To make the deployment private, set `ARTICLE_FINDER_API_KEY` and redeploy (or set `ARTICLE_FINDER_PUBLIC_MODE=0` to make a missing key fail closed). GitHub Actions tests Python 3.10–3.13, browser behavior, lint, security and package contents on pushes to `main`; the live Vercel smoke suite is a separate manual workflow dispatch (`run_production_smoke=true`) and only needs the API key secret when the deployment is private.

## 🚫 Limits and non-claims

| Not claimed | Why it matters |
|---|---|
| ❌ Approval is a quality rating | The gates check documented search, identifier, venue and reading evidence; they do not judge the paper's scientific merit. |
| ❌ A missing record is inferred | Missing or contradictory evidence stays pending, and the fixtures in `examples/` are explicitly placeholders that never demonstrate an approved source. |
| ❌ The rate limits are global | 20 POSTs per minute per client IP and eight simultaneous POSTs are per-process ceilings, not a cross-instance quota; a Vercel firewall rule or another layer is needed for a global cap. |
| ❌ The probes prove every device or route | Timing, field-vitals and browser numbers were measured on the stated machine, network and engines; `audit/README.md` lists what they do not prove, and a real screen-reader session or real phone is not claimed. |
| ❌ A scheduled uptime run is guaranteed | GitHub's cron fired irregularly; `workflow_dispatch` (or an external cron) is the reliable probe, and a failed run opens or updates one incident issue. |
| ❌ Affiliation with the course author | The rule set paraphrases a course deck by Niloofar Mirzaei Chahardeh (I.A.U.) with permission; the deck is not redistributed and this project is not affiliated with or endorsed by her or Islamic Azad University. |

The hosted API runs public by default with a per-instance ceiling and a local resource guard; set `ARTICLE_FINDER_API_KEY` for private mode and `ARTICLE_FINDER_VITALS_SINK` to forward the bounded vitals record. The dashboard observes nothing until the reader presses «اجازه می‌دهم» in the footer, keeps that choice in `localStorage`, and a revocation stops the observers and drops any pending reading. `scripts/web_api.py` never records a URL, a user agent or an address in a `web_vitals` record. Without a sink the line still goes to stderr and the endpoint reports `"drained": false`; nothing is dropped and no visit is ever identified.

## 🧪 Tests

```bash
python3 -m unittest discover -s tests -t tests -v
npm --prefix web run test:coverage
```

The Python suite is network-free and currently holds 584 tests on Python 3.10–3.13, including three README contract tests (the pages, a stale count, and the command line). It additionally covers source evidence gates, citation identity/update checks, APA/IEEE in-text crosswalk, PRISMA count reconciliation, thematic evidence synthesis, claim-to-source mapping, duplicate conflicts, URL/redirect policy, response-size limits and the original draft/PDF regressions. GitHub Actions runs it with branch coverage on `scripts` and `api` enforced at 80%.

The browser suite (`tests/browser_smoke.py`, Chromium/Firefox/WebKit) covers the six routes at 360/390/768/1440px, axe-core with the WCAG 2.2 AA tags, the splash contract and timings, and the accessibility rules axe does not test: WCAG 1.4.10 reflow at 640×512 and 320×640, 1.4.12 text spacing, 44px targets, and keyboard-only navigation. `tests/accessibility_tree.py` reads the renderer accessibility tree on Chromium for the six routes at mobile and desktop width and requires one level-1 heading first, no skipped level, a `main` landmark and a name on every control and image — the tree a screen reader traverses, not a substitute for a screen-reader session. `tests/lighthouse_budget.py` turns two runs per profile into a pass/fail budget (accessibility, best-practices, SEO, FCP and CLS are hard gates; performance is a regression ratchet against `tests/lighthouse-baseline.json`, gated on the better of the two runs and [`docs/performance.md`](docs/performance.md) records the measured numbers and why they are still low). The dashboard unit suite is 81 tests in 12 files with coverage floors of 60% statements, 68% branches, 44% functions and 60% lines; CI runs it on Node 22 and 24.

Field vitals from real visits arrive as one `web_vitals` JSON line per visit in the platform log; the dashboard observes nothing until the reader presses «اجازه می‌دهم» in the footer, keeps that choice in `localStorage`, and a revocation stops the observers and drops any pending reading. Set `ARTICLE_FINDER_VITALS_SINK` to a public HTTPS collector (and optionally `ARTICLE_FINDER_VITALS_SINK_TOKEN` for a bearer token) and the same bounded record is forwarded there, because hosted logs are short-lived. The guard refuses plain HTTP, credentials in the URL and private addresses. `scripts/vitals_summary.py` turns exported JSON lines, or the `message` field of a log-drain record, into per-metric count/min/p50/p75/max, and `scripts/vitals_pull.py` fetches the records from a collector inbox into that JSONL form. Without a sink the line still goes to stderr and the endpoint reports `"drained": false`; `GET /api` exposes the same state as `vitals_drain`; nothing is dropped and no visit is ever identified. `field-vitals.yml` samples production from a GitHub runner daily (and on demand), writes the p50/p75 with the same summariser, and keeps a 90-day artifact, so the number does not depend on one network or on a free inbox that expires; the first runner sample measured LCP p75 560 ms, TTFB p75 93 ms and CLS p75 0.001 over five cold visits. `uptime.yml` is a scheduled probe of the production API, a security-header check and two routes; it compares the deployed version with the `VERSION` file of the commit it checks out, has run on its schedule and by dispatch, and a failure files one `uptime` issue with the run URL and commit. The schedule is **best-effort**: GitHub fired it once in the first eight hours after the file was added and skipped the following half-hour slots, while `gh workflow run uptime.yml` started every dispatched run immediately, so the cron is a convenience and the dispatch is the reliable probe. [`docs/field-vitals.md`](docs/field-vitals.md) holds both live samples and says which one measured the product and which one measured a home connection.

| Bug | What it did |
|---|---|
| a table *mention* counted as a table | reported "1 table" for a draft with none |
| Persian-year citations missed | `(۱۴۰۲)` invisible to the citation check |
| English text in the Persian table | RTL leak in every `--lang fa` run |
| HTML error page accepted as PDF | a 200 response is not a download |
| uptime probe pinned to 1.1.0 | every scheduled run went red after 1.1.0 while production was healthy |

## ⭐ Star history

<a href="https://star-history.com/#mk18dev/article-finder&Date"><img src="https://api.star-history.com/svg?repos=mk18dev/article-finder&type=Date" width="820" alt="Star history chart" /></a>

## 📄 License

Released under the MIT license — see [`LICENSE`](LICENSE). Copyright 2026 Kooroush Masoumi. You may use, copy, modify, merge, publish, distribute, sublicense and sell copies of this software, including for commercial work. Keep the copyright and permission notices in every copy or substantial part of it. The software is provided “as is”, without warranty of any kind. Tag `v1.1.4` names this release; the version badge points at the current [release](https://github.com/mk18dev/article-finder/releases), changes are listed in [`CHANGELOG.md`](CHANGELOG.md), the commands a pull request must pass are in [`CONTRIBUTING.md`](CONTRIBUTING.md), and a security report goes to [`SECURITY.md`](SECURITY.md). The rule set paraphrases a course deck by **Niloofar Mirzaei Chahardeh** (I.A.U.) with the author’s permission; the deck is not redistributed and the licence split is in [`NOTICE`](NOTICE). Not affiliated with, or endorsed by, the deck’s author or Islamic Azad University. Copy the files, rename the sections, keep the contract; that is the whole point.

<p align="center">
  <img src="docs/brand/hero.jpg" alt="MK18.Dev maker mark">
</p>

<p align="center">
<p align="center">
  <a href="https://buymeacoffee.com/mk18dev"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=%E2%98%95&slug=mk18dev&button_colour=23D4D4&font_colour=02080A&font_family=Poppins&outline_colour=02080A&coffee_colour=ffffff" alt="Buy me a coffee" height="44"></a>
</p>

<p align="center">
  📮 <a href="mailto:mk18.dev@gmail.com">mk18.dev@gmail.com</a> · 🧰 part of the MK18.Dev shelf
</p>

</div>
