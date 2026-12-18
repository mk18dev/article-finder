"""The scheduled probe must compare against the repository, not a typed literal.

The workflow pinned the API version to `1.1.0`. Nothing failed when the app
moved to 1.1.1 and 1.1.2, so the probe went red twice an hour for days while
production was healthy, and a badge nobody can trust is worse than no badge.
"""
from __future__ import annotations

import re
import unittest
from pathlib import Path

WORKFLOW = Path(__file__).resolve().parents[1] / ".github" / "workflows" / "uptime.yml"


class UptimeWorkflowTests(unittest.TestCase):
    def setUp(self):
        # The installed archive ships the package, not the repository's
        # .github directory, and the packaged-suite job runs these tests from
        # there.
        if not WORKFLOW.exists():
            self.skipTest("the workflow lives in the repository, not in the archive")
        self.text = WORKFLOW.read_text(encoding="utf-8")

    def test_the_expected_version_comes_from_the_version_file(self):
        self.assertIn("< VERSION", self.text)
        self.assertIn("EXPECTED_VERSION", self.text)

    def test_no_release_number_is_typed_into_the_workflow(self):
        pinned = re.findall(r"version'\s*\]\s*==\s*'\d+\.\d+\.\d+'", self.text)
        self.assertEqual(pinned, [], f"pinned version in the probe: {pinned}")

    def test_the_probe_still_checks_the_health_contract(self):
        for field in ("d['ok']", "d['version']", "d['auth_mode']", "vitals_drain"):
            self.assertIn(field, self.text)


if __name__ == "__main__":
    unittest.main()
