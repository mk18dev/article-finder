from __future__ import annotations

import io
import json
import os
import threading
import time
import urllib.error
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace
from unittest.mock import Mock, patch

from scripts import web_api as api


class SourceInputTests(unittest.TestCase):
    def payload(self, **overrides):
        value = {
            "entries": [{
                "doi": "10.3233/IDA-163209",
                "category": "concept",
                "keyword": "Survey + hybrid recommender systems",
                "area": "computer science",
                "subject": "hybrid recommender systems",
            }],
            "cutoff": "B",
            "language": "fa",
        }
        value.update(overrides)
        return value

    def test_validate_payload_returns_validated_entries(self):
        entries, cutoff, language, bibliography = api.validate_source_payload(self.payload())
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0]["doi"], "10.3233/IDA-163209")
        self.assertEqual(cutoff, "B")
        self.assertEqual(language, "fa")
        self.assertIsNone(bibliography)

    def test_accepts_plain_doi_and_doi_url(self):
        self.assertEqual(api.normalize_doi("10.3233/IDA-163209"), "10.3233/IDA-163209")
        self.assertEqual(
            api.normalize_doi("https://doi.org/10.3233/IDA-163209"),
            "10.3233/IDA-163209",
        )

    def test_rejects_foreign_doi_host_and_query_injection(self):
        with self.assertRaises(api.RequestError):
            api.normalize_doi("https://evil.example/10.1234/test")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("10.1234/test?next=https://example.com")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("10.1234/test#fragment")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("https://doi.org:444/10.1234/test")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("http://doi.org/10.1234/test")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("https://doi.org/10.1234/a%00b")
        with self.assertRaises(api.RequestError):
            api.normalize_doi("https://doi.org/10.1234/a%0d%0ab")

    def test_requires_supported_category_and_search_keyword(self):
        payload = self.payload()
        payload["entries"][0]["category"] = "misc"
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

        payload = self.payload()
        payload["entries"][0]["keyword"] = "hybrid recommender systems"
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

    def test_rejects_duplicate_dois_and_oversized_batches(self):
        payload = self.payload()
        payload["entries"].append(dict(payload["entries"][0]))
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

        payload = self.payload()
        payload["entries"] = [dict(payload["entries"][0]) for _ in range(api.MAX_SOURCE_ENTRIES + 1)]
        for index, entry in enumerate(payload["entries"]):
            entry["doi"] = f"10.1234/paper-{index}"
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

    def test_accepts_bounded_gate_evidence(self):
        payload = self.payload()
        payload["entries"][0].update({
            "specialized": True,
            "tier": "B",
            "judgements": {
                "S1": {
                    "ok": True,
                    "reviewed": True,
                    "evidence_url": "https://example.org/area",
                    "reviewer_id": "reviewer-1",
                    "reviewed_at": "2026-11-23T10:00:00Z",
                    "locator": "page 1",
                    "note": "area confirmed",
                }
            },
            "blacklist_checks": [{"authority": "msrt", "status": "clear"}],
        })
        entries, _, _, _ = api.validate_source_payload(payload)
        self.assertTrue(entries[0]["specialized"])
        self.assertEqual(entries[0]["tier"], "B")
        self.assertEqual(entries[0]["judgements"]["S1"]["ok"], True)
        self.assertEqual(entries[0]["blacklist_checks"][0]["authority"], "msrt")

    def test_evidence_strings_are_trimmed_and_kept_as_data(self):
        payload = self.payload()
        payload["entries"][0]["judgements"] = {"S1": {"note": "  documented  ", "ok": True}}
        entries, _, _, _ = api.validate_source_payload(payload)
        self.assertEqual(entries[0]["judgements"]["S1"]["note"], "documented")
        self.assertIs(entries[0]["judgements"]["S1"]["ok"], True)

    def test_rejects_malformed_or_oversized_evidence(self):
        cases = [
            {"judgements": ["S1"]},
            {"blacklist_checks": {"authority": "msrt"}},
            {"specialized": "yes"},
            {"tier": "Z"},
            {"judgements": {"S1": {"note": "x" * 2100}}},
            {"indexing_evidence": [{"note": "x"}] * 41},
        ]
        for case in cases:
            with self.subTest(case=list(case)):
                payload = self.payload()
                payload["entries"][0].update(case)
                with self.assertRaises(api.RequestError):
                    api.validate_source_payload(payload)

    def test_rejects_deeply_nested_and_control_characters(self):
        deep: dict = {"note": "ok"}
        for _ in range(api.MAX_EVIDENCE_DEPTH + 2):
            deep = {"nested": deep}
        payload = self.payload()
        payload["entries"][0]["judgements"] = deep
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

        payload = self.payload()
        payload["entries"][0]["judgements"] = {"S1": {"note": "bad\x00note"}}
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)

    def test_validates_cutoff_and_language(self):
        payload = self.payload(cutoff="Z")
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)
        payload = self.payload(language="xx")
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)
        payload = self.payload(language=["fa"])
        with self.assertRaises(api.RequestError):
            api.validate_source_payload(payload)


class SourceDiscoveryTests(unittest.TestCase):
    def test_crossref_candidates_include_exact_query_and_search_evidence(self):
        response = {"message": {"items": [{
            "DOI": "10.1234/example.1",
            "title": ["A Real Candidate"],
            "author": [{"given": "Ada", "family": "Lovelace"}],
            "published-online": {"date-parts": [[2025, 4, 1]]},
            "type": "journal-article",
            "publisher": "Example Publisher",
            "container-title": ["Example Journal"],
        }]}}
        with patch.object(api.http_util, "fetch_json", return_value=response) as fetch:
            result = api.run_source_discovery({
                "keyword": "Survey + recommender systems",
                "category": "concept",
                "limit": 4,
            })
        fetch.assert_called_once()
        self.assertEqual(result["provider"], "Crossref")
        self.assertEqual(result["total_returned"], 1)
        candidate = result["candidates"][0]
        self.assertEqual(candidate["doi"], "10.1234/example.1")
        self.assertEqual(candidate["title"], "A Real Candidate")
        self.assertEqual(candidate["authors"], ["Ada Lovelace"])
        self.assertEqual(candidate["year"], 2025)
        evidence = result["plan"][0]["search_evidence"]
        self.assertEqual(evidence["query"], "Survey + recommender systems")
        self.assertEqual(evidence["doi"], candidate["doi"])
        self.assertTrue(evidence["url"].startswith("https://api.crossref.org/works?"))
        self.assertTrue(evidence["searched_at"].endswith("Z"))

    def test_discovery_rejects_invalid_query_category_and_limit(self):
        with self.assertRaises(api.RequestError):
            api.run_source_discovery({"keyword": "recommender systems"})
        with self.assertRaises(api.RequestError):
            api.run_source_discovery({"keyword": "Survey + recommender systems", "category": "other"})
        with self.assertRaises(api.RequestError):
            api.run_source_discovery({"keyword": "Survey + recommender systems", "limit": 5})

    def test_discovery_skips_malformed_and_duplicate_dois(self):
        response = {"message": {"items": [
            {"DOI": "not-a-doi", "title": ["Bad"]},
            {"DOI": "10.1234/dup", "title": ["First"]},
            {"DOI": "10.1234/dup", "title": ["Duplicate"]},
            {"DOI": "10.1234/no-title", "title": []},
        ]}}
        with patch.object(api.http_util, "fetch_json", return_value=response):
            result = api.run_source_discovery({"keyword": "Survey + recommender systems"})
        self.assertEqual([item["title"] for item in result["candidates"]], ["First"])

    def test_discovery_rejects_malformed_crossref_payload(self):
        with patch.object(api.http_util, "fetch_json", return_value={"unexpected": []}):
            with self.assertRaises(api.RequestError) as caught:
                api.run_source_discovery({"keyword": "Survey + recommender systems"})
        self.assertEqual(caught.exception.status, 502)

    def test_discovery_reports_upstream_failure_as_bad_gateway(self):
        with patch.object(api.http_util, "fetch_json", side_effect=OSError("offline")):
            with self.assertRaises(api.RequestError) as caught:
                api.run_source_discovery({"keyword": "Survey + recommender systems"})
        self.assertEqual(caught.exception.status, 502)

    def test_discovery_reports_upstream_rate_limit_as_busy_not_unavailable(self):
        limited = urllib.error.HTTPError(
            "https://api.crossref.org/works", 429, "rate limited", {}, None
        )
        with patch.object(api.http_util, "fetch_json", side_effect=limited):
            with self.assertRaises(api.RequestError) as caught:
                api.run_source_discovery({"keyword": "Survey + recommender systems"})
        self.assertEqual(caught.exception.status, 429)
        self.assertEqual(caught.exception.code, "busy")
        self.assertIn("شلوغ", str(caught.exception))


class SourceExecutionTests(unittest.TestCase):
    def test_existing_verifier_and_renderer_are_used(self):
        doi = "10.3233/IDA-163209"
        article = {
            "title": "A Test Research Paper",
            "authors": ["Writer, A."],
            "year": 2025,
            "type": "journal",
            "venue": "Test Journal",
            "publisher": "IEEE",
            "url": f"https://doi.org/{doi}",
            "doi": doi,
            "category": "concept",
            "tier": "B",
            "tier_verified": True,
            "keyword": "Survey + hybrid recommender systems",
            "cited_by": 4,
            "integrity_status": "not_flagged",
            "crossref_updates": [],
            "steps": {f"S{i}": True for i in range(1, 12)},
            "evidence": {},
            "notes": {"en": "", "fa": ""},
        }
        work = SimpleNamespace(
            kind="journal",
            title=article["title"],
            publisher="IEEE",
            issns=[],
            source_issn="",
        )
        with patch.object(api.verify_source, "build", return_value=(article, work)) as build:
            result = api.run_source_verification({
                "entries": [{
                    "doi": doi,
                    "category": "concept",
                    "keyword": "Survey + hybrid recommender systems",
                }],
                "language": "en",
            })
        build.assert_called_once()
        self.assertTrue(result["ok"])
        self.assertEqual(result["summary"]["approved"], 1)
        self.assertEqual(result["results"][0]["verdict"], "approved")
        self.assertIn("Approved sources", result["table_markdown"])

    def test_upstream_failure_is_reported_per_doi(self):
        doi = "10.3233/IDA-163209"
        failure = urllib.error.HTTPError(
            url="https://api.crossref.org/works/" + doi,
            code=404,
            msg="not found",
            hdrs=None,
            fp=io.BytesIO(b""),
        )
        with patch.object(api.verify_source, "build", side_effect=failure):
            result = api.run_source_verification({
                "entries": [{
                    "doi": doi,
                    "category": "concept",
                    "keyword": "Survey + hybrid recommender systems",
                }],
            })
        self.assertEqual(result["summary"]["errors"], 1)
        self.assertEqual(result["errors"][0]["message"], "رکورد در Crossref پیدا نشد.")


class DraftExecutionTests(unittest.TestCase):
    def test_multiline_persian_draft_is_accepted(self):
        result = api.run_draft_check({
            "draft": "# عنوان\nاین یک پیش‌نویس آزمایشی برای بررسی ساختار مقاله است.\n\n## چکیده\nمتن آزمایشی.",
            "language": "fa",
        })
        self.assertTrue(result["ok"])
        self.assertEqual(result["mode"], "draft")
        self.assertEqual(result["summary"]["total_sections"], 10)
        self.assertGreater(result["summary"]["total_checks"], 0)
        self.assertIn("عنوان", result["table_markdown"])

    def test_manual_rules_are_limited_to_known_rule_ids(self):
        self.assertTrue(api.validate_manual({"T2": {"ok": False, "note": "شاهد کافی نیست"}}))
        with self.assertRaises(api.RequestError):
            api.validate_manual({"UNKNOWN": True})

    def test_manual_verdict_must_be_boolean_or_null(self):
        with self.assertRaises(api.RequestError):
            api.validate_manual({"T2": {"ok": "yes"}})


class VitalsReportTests(unittest.TestCase):
    def test_records_bounded_metrics_as_one_log_event(self):
        with self.assertLogs("article_finder.api", level="INFO") as records:
            result = api.run_vitals_report({
                "metrics": [
                    {"name": "LCP", "value": 1834.5},
                    {"name": "CLS", "value": 0.02},
                ]
            })
        self.assertEqual(result, {"ok": True, "recorded": 2, "drained": False})
        self.assertEqual(len(records.output), 1)
        self.assertIn('"event": "web_vitals"', records.output[0])
        self.assertIn('"LCP": 1834.5', records.output[0])
        self.assertNotIn("metrics=[", records.output[0])

    def test_rejects_missing_or_empty_metrics(self):
        for payload in ({}, {"metrics": []}, {"metrics": "LCP"}):
            with self.assertRaises(api.RequestError):
                api.run_vitals_report(payload)

    def test_rejects_unknown_metric_names(self):
        with self.assertRaises(api.RequestError):
            api.run_vitals_report({"metrics": [{"name": "FID", "value": 12}]})

    def test_rejects_non_numeric_and_non_finite_values(self):
        for value in ("12", True, None, float("nan"), float("inf")):
            with self.assertRaises(api.RequestError):
                api.run_vitals_report({"metrics": [{"name": "INP", "value": value}]})

    def test_rejects_out_of_range_and_duplicate_metrics(self):
        with self.assertRaises(api.RequestError):
            api.run_vitals_report({"metrics": [{"name": "TTFB", "value": 90000}]})
        with self.assertRaises(api.RequestError):
            api.run_vitals_report({
                "metrics": [{"name": "FCP", "value": 10}, {"name": "FCP", "value": 11}]
            })
        with self.assertRaises(api.RequestError):
            api.run_vitals_report({
                "metrics": [{"name": "FCP", "value": 1}] * (len(api.VITAL_METRICS) + 1)
            })


class VitalsDrainTests(unittest.TestCase):
    """The optional drain must deliver the record and never break the response."""

    def setUp(self):
        self.received: list[dict] = []

        class Handler(BaseHTTPRequestHandler):
            def do_POST(inner):  # noqa: N805 - http.server naming
                length = int(inner.headers.get("Content-Length", "0"))
                self.received.append({
                    "body": json.loads(inner.rfile.read(length)),
                    "auth": inner.headers.get("Authorization"),
                })
                inner.send_response(204)
                inner.end_headers()

            def log_message(inner, *args):  # noqa: N805 - silence the test server
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/drain"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def test_forwards_one_bounded_record_and_reports_it(self):
        with patch.dict(os.environ, {"ARTICLE_FINDER_VITALS_SINK": self.url}):
            result = api.run_vitals_report({"metrics": [{"name": "CLS", "value": 0.05}]})
        self.assertEqual(result, {"ok": True, "recorded": 1, "drained": True})
        self.assertEqual(
            self.received, [{"body": {"event": "web_vitals", "metrics": {"CLS": 0.05}},
                             "auth": None}]
        )

    def test_sends_the_optional_bearer_token(self):
        env = {
            "ARTICLE_FINDER_VITALS_SINK": self.url,
            "ARTICLE_FINDER_VITALS_SINK_TOKEN": "drain-secret",
        }
        with patch.dict(os.environ, env):
            api.run_vitals_report({"metrics": [{"name": "LCP", "value": 900}]})
        self.assertEqual(self.received[0]["auth"], "Bearer drain-secret")

    def test_a_broken_sink_never_fails_the_request(self):
        with patch.dict(os.environ, {"ARTICLE_FINDER_VITALS_SINK": "http://127.0.0.1:1/drain"}):
            result = api.run_vitals_report({"metrics": [{"name": "INP", "value": 120}]})
        self.assertEqual(result, {"ok": True, "recorded": 1, "drained": False})

    def test_refuses_a_private_or_plaintext_destination(self):
        refused = [
            "http://example.com/drain",          # plaintext on the public internet
            "http://10.0.0.5/drain",             # private address
            "https://192.168.1.10/drain",        # private address over TLS
            "https://user:pass@example.com/x",   # credentials in the URL
            "file:///etc/passwd",
            "",
        ]
        for url in refused:
            with self.subTest(url=url):
                self.assertFalse(api._vitals_sink_allowed(url))
        self.assertTrue(api._vitals_sink_allowed("https://logs.example.com/in"))
        self.assertTrue(api._vitals_sink_allowed("http://localhost:9000/in"))

    def test_does_not_follow_a_redirect_away_from_the_vetted_host(self):
        """A 30x must not turn the drain into a request to another origin."""
        landed: list[str] = []

        class Elsewhere(BaseHTTPRequestHandler):
            def do_POST(inner):  # noqa: N805 - http.server naming
                landed.append(inner.path)
                inner.send_response(204)
                inner.end_headers()

            def log_message(inner, *args):  # noqa: N805 - silence the test server
                pass

        other = ThreadingHTTPServer(("127.0.0.1", 0), Elsewhere)
        threading.Thread(target=other.serve_forever, daemon=True).start()
        target = f"http://127.0.0.1:{other.server_address[1]}/elsewhere"

        class Redirector(BaseHTTPRequestHandler):
            def do_POST(inner):  # noqa: N805 - http.server naming
                inner.send_response(302)
                inner.send_header("Location", target)
                inner.end_headers()

            def log_message(inner, *args):  # noqa: N805 - silence the test server
                pass

        redirector = ThreadingHTTPServer(("127.0.0.1", 0), Redirector)
        threading.Thread(target=redirector.serve_forever, daemon=True).start()
        entry = f"http://127.0.0.1:{redirector.server_address[1]}/drain"
        try:
            with patch.dict(os.environ, {"ARTICLE_FINDER_VITALS_SINK": entry}):
                result = api.run_vitals_report({"metrics": [{"name": "LCP", "value": 900}]})
        finally:
            redirector.shutdown()
            redirector.server_close()
            other.shutdown()
            other.server_close()
        self.assertEqual(result, {"ok": True, "recorded": 1, "drained": False})
        self.assertEqual(landed, [])


class RequestBoundaryTests(unittest.TestCase):
    def test_health_contract_exposes_four_modes_and_cli_only_boundaries(self):
        request = object.__new__(api.handler)
        request.headers = {}
        request.path = "/api"
        sent = {}
        request._send = lambda status, payload: sent.update(status=status, payload=payload)
        request.do_GET()
        self.assertEqual(sent["status"], 200)
        self.assertEqual(
            {mode["id"]: mode["surface"] for mode in sent["payload"]["modes"]},
            {
                "source-verification": "web-api",
                "draft-checking": "web-api",
                "systematic-review": "cli-only",
                "citation-identity-audit": "cli-only",
            },
        )
        self.assertIn("full-text-retrieval-cli", sent["payload"]["capabilities"])
        self.assertIs(sent["payload"]["vitals_drain"], False)
        self.assertEqual(sent["payload"]["rate_limit"]["scope"], "per-instance")
        self.assertEqual(
            sent["payload"]["rate_limit"]["public_posts_per_minute"],
            api._RATE_LIMITER.limit,
        )

    def test_health_reports_a_ready_drain_only_for_an_accepted_sink(self):
        cases = {
            "https://logs.example.com/in": True,
            "https://192.168.1.10/in": False,
            "http://example.com/in": False,
            "": False,
        }
        for url, expected in cases.items():
            with self.subTest(sink=url):
                request = object.__new__(api.handler)
                request.headers = {}
                request.path = "/api"
                sent = {}
                request._send = lambda status, payload: sent.update(payload=payload)
                with patch.dict(os.environ, {"ARTICLE_FINDER_VITALS_SINK": url}):
                    request.do_GET()
                self.assertIs(sent["payload"]["vitals_drain"], expected)

    def test_draft_limit_is_enforced_at_180000_characters(self):
        with self.assertRaises(api.RequestError) as raised:
            api.run_draft_check({"draft": "x" * (api.MAX_DRAFT_CHARS + 1), "language": "fa"})
        self.assertEqual(raised.exception.status, 422)

    def test_same_origin_guard_rejects_scheme_mismatch(self):
        request = object.__new__(api.handler)
        request.headers = {
            "Origin": "https://article-finder.vercel.app",
            "Host": "article-finder.vercel.app",
            "X-Forwarded-Proto": "http",
        }
        self.assertFalse(request._same_origin())

    def test_same_origin_guard_rejects_external_origin(self):
        request = object.__new__(api.handler)
        request.headers = {
            "Origin": "https://attacker.example",
            "Host": "article-finder.vercel.app",
        }
        self.assertFalse(request._same_origin())

    def test_same_origin_guard_accepts_matching_origin(self):
        request = object.__new__(api.handler)
        request.headers = {
            "Origin": "https://article-finder.vercel.app",
            "Host": "article-finder.vercel.app",
            "X-Forwarded-Proto": "https",
        }
        self.assertTrue(request._same_origin())

    def test_request_logging_never_formats_request_data_or_credentials(self):
        request = object.__new__(api.handler)
        parent = api.handler.__mro__[1]
        with patch.object(parent, "log_message") as log_message:
            request.log_message("Authorization: %s", "Bearer must-not-be-logged")
        log_message.assert_called_once_with("Article Finder API request")
        self.assertNotIn("must-not-be-logged", str(log_message.call_args))

    def test_optional_bearer_key_uses_constant_time_comparison(self):
        request = object.__new__(api.handler)
        request.headers = {"Authorization": "Bearer correct-test-key"}
        with patch.dict("os.environ", {"ARTICLE_FINDER_API_KEY": "correct-test-key"}, clear=False):
            self.assertTrue(request._authorized())
        request.headers = {"Authorization": "Bearer incorrect-test-key"}
        with patch.dict("os.environ", {"ARTICLE_FINDER_API_KEY": "correct-test-key"}, clear=False):
            self.assertFalse(request._authorized())

    def test_no_configured_key_keeps_local_public_mode_explicit(self):
        request = object.__new__(api.handler)
        request.headers = {}
        with patch.dict("os.environ", {}, clear=True):
            self.assertEqual(request._auth_mode(), "public")
            self.assertTrue(request._authorized())

    def test_vercel_without_key_is_usable(self):
        # A fresh deploy should work; nobody should have to set a secret first.
        request = object.__new__(api.handler)
        request.headers = {}
        with patch.dict("os.environ", {"VERCEL": "1"}, clear=True):
            self.assertEqual(request._auth_mode(), "public")
            self.assertTrue(request._authorized())

    def test_public_mode_can_be_turned_off_explicitly(self):
        request = object.__new__(api.handler)
        request.headers = {}
        with patch.dict("os.environ", {"VERCEL": "1", "ARTICLE_FINDER_PUBLIC_MODE": "0"}, clear=True):
            self.assertEqual(request._auth_mode(), "misconfigured")
            self.assertFalse(request._authorized())

    def test_post_returns_503_when_process_capacity_is_exhausted(self):
        request = object.__new__(api.handler)
        sent = {}
        request._send = lambda status, payload, **kwargs: sent.update(
            status=status, payload=payload, headers=kwargs.get("headers")
        )
        request._do_POST_inner = Mock()
        slots = Mock()
        slots.acquire.return_value = False
        with patch.object(api, "_REQUEST_SLOTS", slots):
            request.do_POST()
        self.assertEqual(sent["status"], 503)
        self.assertEqual(sent["payload"]["code"], "busy")
        self.assertIn("ظرفیت", sent["payload"]["error"])
        self.assertEqual(sent["headers"]["Retry-After"], "5")
        request._do_POST_inner.assert_not_called()
        slots.release.assert_not_called()

    def test_post_releases_process_capacity_after_handler_failure(self):
        request = object.__new__(api.handler)
        request._do_POST_inner = Mock(side_effect=RuntimeError("test"))
        slots = Mock()
        slots.acquire.return_value = True
        with patch.object(api, "_REQUEST_SLOTS", slots):
            with self.assertRaises(RuntimeError):
                request.do_POST()
        slots.release.assert_called_once_with()


class PublicRateLimitTests(unittest.TestCase):
    def test_limiter_allows_up_to_the_ceiling_then_blocks(self):
        limiter = api.PostRateLimiter(limit=2, window=60)
        self.assertEqual(limiter.allow("ip", now=0.0), (True, 0.0))
        self.assertEqual(limiter.allow("ip", now=1.0), (True, 0.0))
        allowed, retry_after = limiter.allow("ip", now=2.0)
        self.assertFalse(allowed)
        self.assertAlmostEqual(retry_after, 58.0)

    def test_limiter_window_slides_and_isolates_clients(self):
        limiter = api.PostRateLimiter(limit=1, window=10)
        self.assertTrue(limiter.allow("a", now=0.0)[0])
        self.assertFalse(limiter.allow("a", now=5.0)[0])
        self.assertTrue(limiter.allow("b", now=5.0)[0])
        self.assertTrue(limiter.allow("a", now=11.0)[0])

    def test_client_key_prefers_the_forwarded_hop(self):
        request = object.__new__(api.handler)
        request.headers = {"X-Forwarded-For": "203.0.113.9, 10.0.0.1"}
        request.client_address = ("127.0.0.1", 1234)
        self.assertEqual(request._client_key(), "203.0.113.9")
        request.headers = {}
        self.assertEqual(request._client_key(), "127.0.0.1")

    def test_public_mode_sends_429_with_retry_after(self):
        request = object.__new__(api.handler)
        request.headers = {}
        request.client_address = ("203.0.113.9", 1234)
        request._auth_mode = Mock(return_value="public")
        request._send = Mock()
        limiter = Mock()
        limiter.allow.return_value = (False, 12.2)
        with patch.object(api, "_RATE_LIMITER", limiter):
            self.assertTrue(request._rate_limit_public_post())
        status, payload = request._send.call_args.args
        self.assertEqual(status, 429)
        self.assertIn("سقف", payload["error"])
        self.assertEqual(request._send.call_args.kwargs["headers"]["Retry-After"], "13")

    def test_keyed_mode_bypasses_the_public_limiter(self):
        request = object.__new__(api.handler)
        request.headers = {}
        request._auth_mode = Mock(return_value="key_required")
        request._send = Mock()
        limiter = Mock()
        with patch.object(api, "_RATE_LIMITER", limiter):
            self.assertFalse(request._rate_limit_public_post())
        limiter.allow.assert_not_called()
        request._send.assert_not_called()


class RequestLogTests(unittest.TestCase):
    """One JSON line per response, and no request content in it."""

    def test_event_has_no_query_string_or_payload(self):
        event = api.request_event(
            method="POST",
            path="/api?token=secret",
            status=401,
            action=None,
            duration_ms=7,
        )
        self.assertEqual(event["path"], "/api")
        self.assertEqual(
            set(event), {"event", "method", "path", "status", "action", "duration_ms"}
        )
        self.assertNotIn("secret", json.dumps(event))

    def test_send_writes_exactly_one_json_line(self):
        request = object.__new__(api.handler)
        request.wfile = io.BytesIO()
        request.send_response = Mock()
        request.send_header = Mock()
        request.end_headers = Mock()
        request.command = "POST"
        request.path = "/api"
        request._action = "verify_sources"
        request._started = time.monotonic()
        with patch.object(api._LOGGER, "info") as info:
            request._send(200, {"ok": True})
        self.assertEqual(info.call_count, 1)
        record = json.loads(info.call_args.args[0])
        self.assertEqual(record["status"], 200)
        self.assertEqual(record["action"], "verify_sources")
        self.assertEqual(record["event"], "api_request")


if __name__ == "__main__":
    unittest.main()
