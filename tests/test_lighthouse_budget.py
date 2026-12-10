from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).with_name("lighthouse_budget.py")
SPEC = importlib.util.spec_from_file_location("lighthouse_budget", MODULE_PATH)
assert SPEC and SPEC.loader
budget = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(budget)


def report(performance: float, fcp: float = 1200.0, cls: float = 0.0) -> dict:
    return {
        "categories": {
            "performance": {"score": performance},
            "accessibility": {"score": 1.0},
            "best-practices": {"score": 1.0},
            "seo": {"score": 1.0},
        },
        "audits": {
            "first-contentful-paint": {"numericValue": fcp},
            "cumulative-layout-shift": {"numericValue": cls},
            "largest-contentful-paint": {"numericValue": 2400.0},
            "total-blocking-time": {"numericValue": 100.0},
            "speed-index": {"numericValue": 1500.0},
        },
    }


class RunTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def write(self, name: str, payload: dict) -> str:
        path = Path(self.tmp.name) / name
        path.write_text(json.dumps(payload), encoding="utf-8")
        return str(path)

    def run_budget(self, *paths: str) -> tuple[int, str]:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = budget.main(list(paths))
        return code, out.getvalue()

    def test_gates_the_better_of_two_runs_on_one_profile(self):
        paths = [
            self.write("mobile-1.json", report(0.85, fcp=2731.9)),
            self.write("mobile-2.json", report(0.95, fcp=1053.3)),
        ]
        code, output = self.run_budget(*paths)
        self.assertEqual(code, 0, output)
        self.assertIn("mobile: 2 run(s), performance 85, 95", output)
        self.assertIn("runner noise", output)

    def test_fails_when_both_runs_fall_under_the_ratchet(self):
        paths = [
            self.write("mobile-1.json", report(0.80)),
            self.write("mobile-2.json", report(0.81)),
        ]
        code, output = self.run_budget(*paths)
        self.assertEqual(code, 1)
        self.assertIn("fell below the 82 regression ratchet", output)

    def test_fails_when_the_better_run_exceeds_the_fcp_budget(self):
        paths = [
            self.write("mobile-1.json", report(0.95, fcp=2600.0)),
            self.write("mobile-2.json", report(0.94, fcp=2700.0)),
        ]
        code, output = self.run_budget(*paths)
        self.assertEqual(code, 1)
        self.assertIn("first-contentful-paint 2600.0ms exceeds the 2500.0ms budget", output)

    def test_desktop_and_mobile_are_gated_separately(self):
        paths = [
            self.write("desktop-1.json", report(1.0)),
            self.write("mobile-1.json", report(0.60)),
        ]
        code, output = self.run_budget(*paths)
        self.assertEqual(code, 1)
        self.assertIn("desktop: 1 run(s), performance 100", output)
        self.assertIn("mobile: performance 60.0 fell below the 82 regression ratchet", output)

    def test_stops_on_a_profile_without_a_baseline(self):
        code, output = self.run_budget(self.write("tablet-1.json", report(0.5)))
        self.assertEqual(code, 1)
        self.assertIn("tablet: no baseline entry", output)


if __name__ == "__main__":
    unittest.main()
