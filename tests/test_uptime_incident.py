from __future__ import annotations

import os
import unittest
import urllib.error
from typing import Any
from unittest import mock

from scripts import uptime_incident

RUN = "https://github.com/o/r/actions/runs/1"


class _FakeResponse:
    def __init__(self, status: int = 200, raw: bytes = b'{"number": 7}') -> None:
        self.status = status
        self.reason = "OK"
        self.headers = {}
        self._raw = raw

    def read(self) -> bytes:
        return self._raw


class _FakeConnection:
    def __init__(self, host: str, timeout: int = 0) -> None:
        self.host = host
        self.requests: list[dict[str, Any]] = []
        self.response = _FakeResponse()

    def request(self, method, path, body=None, headers=None):
        self.requests.append({"method": method, "path": path, "body": body, "headers": headers or {}})

    def getresponse(self):
        return self.response

    def close(self) -> None:
        pass


class PlanTests(unittest.TestCase):
    def test_a_fresh_failure_opens_one_labelled_issue(self):
        path, body = uptime_incident.plan(None, "https://x.test", RUN, "abc123", "2026-12-10T00:00:00Z")
        self.assertEqual(path, "/issues")
        self.assertEqual(body["labels"], ["uptime"])
        self.assertIn("https://x.test", str(body["title"]))
        self.assertIn(RUN, str(body["body"]))
        self.assertIn("abc123", str(body["body"]))

    def test_a_repeated_failure_comments_on_the_open_issue(self):
        path, body = uptime_incident.plan(41, "https://x.test", RUN, "abc123", "2026-12-10T00:00:00Z")
        self.assertEqual(path, "/issues/41/comments")
        self.assertNotIn("labels", body)
        self.assertIn(RUN, str(body["body"]))

    def test_the_title_names_the_url_that_failed(self):
        _, body = uptime_incident.plan(None, "https://staging.test", RUN, "abc", "now")
        self.assertEqual(body["title"], "Production probe failed: https://staging.test")


class CallTests(unittest.TestCase):
    """The request itself: the API rejects one that carries no User-Agent."""

    def _call(self, response: _FakeResponse) -> _FakeConnection:
        connection = _FakeConnection("api.github.com")
        connection.response = response
        with (
            mock.patch.object(uptime_incident.http.client, "HTTPSConnection", lambda *a, **k: connection),
            mock.patch.dict(os.environ, {"GH_TOKEN": "test-token", "GITHUB_REPOSITORY": "o/r"}),
        ):
            uptime_incident.call("POST", "/issues", {"title": "x"})
        return connection

    def test_every_request_names_a_user_agent(self):
        connection = self._call(_FakeResponse())
        headers = connection.requests[0]["headers"]
        self.assertTrue(headers.get("User-Agent"))
        self.assertEqual(headers["Authorization"], "Bearer test-token")

    def test_a_rejected_request_reports_the_api_answer(self):
        response = _FakeResponse(403, b'{"message":"Request forbidden by administrative rules"}')
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self._call(response)
        self.assertIn("administrative rules", str(caught.exception))


if __name__ == "__main__":
    unittest.main()
