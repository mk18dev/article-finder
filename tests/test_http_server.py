from __future__ import annotations

import json
import socket
import tempfile
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
import unittest
import urllib.error
import urllib.request
from unittest.mock import patch

from scripts.serve import ArticleFinderHandler, RequestTimeoutHTTPServer, bind_host
from scripts.web_api import handler as VercelAPIHandler
from scripts import http_util
from scripts import web_api


class ArticleFinderHTTPServerTests(unittest.TestCase):
    def setUp(self):
        """Each HTTP test starts with an empty per-IP quota."""
        web_api._RATE_LIMITER = web_api.PostRateLimiter()

    def test_importing_server_does_not_mutate_cli_transport_defaults(self):
        self.assertEqual(http_util.TIMEOUT, 30)
        self.assertEqual(http_util.RETRIES, 3)

    def test_local_server_binds_loopback_unless_overridden(self):
        with patch.dict("os.environ", {}, clear=True):
            self.assertEqual(bind_host(), "127.0.0.1")
        with patch.dict("os.environ", {"HOST": "0.0.0.0"}, clear=True):
            self.assertEqual(bind_host(), "0.0.0.0")

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        dist = Path(cls.tmp.name)
        (dist / "assets").mkdir()
        (dist / "favicon.svg").write_text(
            "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M4 4h16v16H4z' fill='#e2a03f'/></svg>",
            encoding="utf-8",
        )
        (dist / "index.html").write_text(
            "<!doctype html><html lang=\"fa\" dir=\"rtl\"><head><title>مقاله‌یاب</title>"
            "<script type=\"module\" src=\"/assets/index.js\"></script></head>"
            "<body><div id=\"root\"></div></body></html>",
            encoding="utf-8",
        )
        (dist / "assets" / "index.js").write_text("console.log('article finder dashboard');\n" * 5, encoding="utf-8")
        (dist / "assets" / "index.css").write_text(":root{color-scheme:dark}\n" * 5, encoding="utf-8")
        cls.env = patch.dict("os.environ", {"ARTICLE_FINDER_WEB_DIST": cls.tmp.name})
        cls.env.start()
        cls.server = RequestTimeoutHTTPServer(("127.0.0.1", 0), ArticleFinderHandler)
        cls.server.daemon_threads = True
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)
        cls.env.stop()
        cls.tmp.cleanup()

    def request(self, path, data=None, headers=None, method=None):
        request = urllib.request.Request(
            self.base + path,
            data=data,
            headers=headers or {},
            method=method,
        )
        try:
            return urllib.request.urlopen(request, timeout=3)
        except urllib.error.HTTPError as error:
            return error


    def test_server_socket_has_bounded_read_timeout(self):
        server = RequestTimeoutHTTPServer(
            ("127.0.0.1", 0), ArticleFinderHandler, request_timeout=0.25
        )
        client = socket.create_connection(server.server_address, timeout=1)
        accepted, _ = server.get_request()
        try:
            self.assertEqual(accepted.gettimeout(), 0.25)
        finally:
            accepted.close()
            client.close()
            server.server_close()

    def test_root_serves_real_ui_with_security_headers(self):
        response = self.request("/")
        body = response.read().decode("utf-8")
        self.assertEqual(response.status, 200)
        self.assertIn("text/html", response.headers["Content-Type"])
        self.assertIn('id="root"', body)
        self.assertIn('dir="rtl"', body)
        self.assertEqual(response.headers["X-Frame-Options"], "DENY")
        self.assertIn("default-src 'self'", response.headers["Content-Security-Policy"])
        self.assertIn("https://api.openalex.org", response.headers["Content-Security-Policy"])
        self.assertIn(
            "style-src 'self' 'unsafe-inline'",
            response.headers["Content-Security-Policy"],
            "inline style attributes carry progress widths and stagger delays",
        )
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_vercel_csp_matches_the_local_server(self):
        config = json.loads(
            (Path(__file__).resolve().parents[1] / "vercel.json").read_text(encoding="utf-8")
        )
        headers = {
            header["key"]: header["value"]
            for group in config["headers"]
            for header in group["headers"]
        }
        csp = headers["Content-Security-Policy"]
        self.assertIn("script-src 'self'", csp)
        self.assertIn("style-src 'self' 'unsafe-inline'", csp)
        self.assertNotIn("script-src 'self' 'unsafe-inline'", csp)

    def test_static_assets_are_served_with_immutable_cache(self):
        for path, content_type in (
            ("/assets/index.css", "text/css"),
            ("/assets/index.js", "text/javascript"),
            ("/favicon.svg", "image/svg+xml"),
        ):
            with self.subTest(path=path):
                response = self.request(path)
                self.assertEqual(response.status, 200)
                self.assertIn(content_type, response.headers["Content-Type"])
                self.assertGreater(len(response.read()), 100)

    def test_spa_route_falls_back_to_index_but_missing_assets_do_not(self):
        route = self.request("/deck")
        self.assertEqual(route.status, 200)
        self.assertIn('id="root"', route.read().decode("utf-8"))
        missing = self.request("/assets/missing.js")
        self.assertEqual(missing.status, 404)
        self.assertEqual(json.loads(missing.read())["ok"], False)

    def test_missing_dashboard_build_returns_actionable_503(self):
        with patch.dict("os.environ", {"ARTICLE_FINDER_WEB_DIST": str(Path(self.tmp.name) / "absent")}):
            response = self.request("/")
        self.assertEqual(response.status, 503)
        self.assertIn("npm", json.loads(response.read())["error"])

    def test_health_endpoint_is_live(self):
        response = self.request("/api")
        payload = json.loads(response.read())
        self.assertEqual(response.status, 200)
        self.assertTrue(payload["ok"])
        self.assertEqual(payload["service"], "article-finder")
        self.assertEqual(payload["version"], "1.1.3")
        self.assertIn("source-discovery", payload["capabilities"])

    def test_draft_api_executes_existing_engine(self):
        payload = json.dumps({
            "action": "check_draft",
            "language": "fa",
            "draft": "# عنوان\nاین متن برای آزمون یکپارچه سرور نوشته شده است.\n\n## چکیده\nمتن آزمایشی مقاله.",
        }).encode("utf-8")
        response = self.request(
            "/api",
            data=payload,
            headers={"Content-Type": "application/json"},
        )
        result = json.loads(response.read())
        self.assertEqual(response.status, 200)
        self.assertTrue(result["ok"])
        self.assertEqual(result["mode"], "draft")
        self.assertGreater(result["summary"]["total_checks"], 0)


    def test_crossref_discovery_is_exposed_through_http_api(self):
        crossref_result = {"message": {"items": [{
            "DOI": "10.1234/http-discovery",
            "title": ["HTTP Discovery Candidate"],
            "published-online": {"date-parts": [[2024]]},
            "type": "journal-article",
            "publisher": "Example Publisher",
            "container-title": ["Example Journal"],
        }]}}
        payload = json.dumps({
            "action": "discover_sources",
            "keyword": "Survey + recommender systems",
            "category": "concept",
        }).encode("utf-8")
        with patch("scripts.web_api.http_util.fetch_json", return_value=crossref_result):
            response = self.request(
                "/api",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
        result = json.loads(response.read())
        self.assertEqual(response.status, 200)
        self.assertTrue(result["ok"])
        self.assertEqual(result["mode"], "discovery")
        self.assertEqual(result["candidates"][0]["doi"], "10.1234/http-discovery")
        self.assertEqual(result["plan"][0]["search_evidence"]["query"], "Survey + recommender systems")

    def test_unknown_paths_do_not_expose_files(self):
        response = self.request("/../../README.md")
        self.assertEqual(response.status, 404)
        self.assertEqual(json.loads(response.read())["ok"], False)

    def test_head_serves_headers_without_body(self):
        response = self.request("/", method="HEAD")
        self.assertEqual(response.status, 200)
        self.assertEqual(response.read(), b"")

    def test_api_key_is_enforced_when_configured(self):
        with patch.dict("os.environ", {"ARTICLE_FINDER_API_KEY": "railway-test-secret"}):
            denied = self.request("/api", data=b'{"action":"invalid"}',
                                  headers={"Content-Type": "application/json"})
            allowed = self.request("/api", data=b'{"action":"invalid"}',
                                   headers={"Content-Type": "application/json",
                                            "Authorization": "Bearer railway-test-secret"})
        self.assertEqual(denied.status, 401)
        self.assertEqual(allowed.status, 400)


class VercelFunctionRootTests(unittest.TestCase):
    def setUp(self):
        """Each HTTP test starts with an empty per-IP quota."""
        web_api._RATE_LIMITER = web_api.PostRateLimiter()

    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), VercelAPIHandler)
        cls.server.daemon_threads = True
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def test_vercel_function_paths_are_health_endpoints(self):
        # The assertion is about the payload, not the latency: a shared runner
        # under coverage tracing stalled this localhost socket past 3 s once and
        # failed the 1.1.2 gate for no product reason.
        for path in ("/", "/index", "/index.py", "/api", "/api/index", "/api/index.py"):
            with self.subTest(path=path):
                response = urllib.request.urlopen(self.base + path, timeout=10)
                payload = json.loads(response.read())
                self.assertEqual(response.status, 200)
                self.assertTrue(payload["ok"])
                self.assertIn("source-discovery", payload["capabilities"])

    def test_vercel_function_root_accepts_api_post(self):
        body = json.dumps({
            "action": "check_draft",
            "language": "fa",
            "draft": "# عنوان\\nاین یک متن آزمایشی برای مسیر ریشه تابع است.\\n\\n## چکیده\\nمتن آزمایشی.",
        }).encode("utf-8")
        request = urllib.request.Request(
            self.base + "/",
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        response = urllib.request.urlopen(request, timeout=10)
        payload = json.loads(response.read())
        self.assertEqual(response.status, 200)
        self.assertEqual(payload["mode"], "draft")



if __name__ == "__main__":
    unittest.main()
