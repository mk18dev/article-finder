from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "tools" / "uptime_incident.py"
SPEC = importlib.util.spec_from_file_location("uptime_incident", MODULE_PATH)
assert SPEC and SPEC.loader
incident = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(incident)

RUN = "https://github.com/o/r/actions/runs/1"


class PlanTests(unittest.TestCase):
    def test_a_fresh_failure_opens_one_labelled_issue(self):
        path, body = incident.plan(None, "https://x.test", RUN, "abc123", "2026-12-10T00:00:00Z")
        self.assertEqual(path, "/issues")
        self.assertEqual(body["labels"], ["uptime"])
        self.assertIn("https://x.test", str(body["title"]))
        self.assertIn(RUN, str(body["body"]))
        self.assertIn("abc123", str(body["body"]))

    def test_a_repeated_failure_comments_on_the_open_issue(self):
        path, body = incident.plan(41, "https://x.test", RUN, "abc123", "2026-12-10T00:00:00Z")
        self.assertEqual(path, "/issues/41/comments")
        self.assertNotIn("labels", body)
        self.assertIn(RUN, str(body["body"]))

    def test_the_title_names_the_url_that_failed(self):
        _, body = incident.plan(None, "https://staging.test", RUN, "abc", "now")
        self.assertEqual(body["title"], "Production probe failed: https://staging.test")


if __name__ == "__main__":
    unittest.main()
