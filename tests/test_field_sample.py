from __future__ import annotations

import importlib.util
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("field_sample", ROOT / "tools" / "field_sample.py")
assert SPEC and SPEC.loader
field_sample = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(field_sample)

from scripts import vitals_summary  # noqa: E402 - after the module path is set


class RecordShapeTests(unittest.TestCase):
    """The probe and the summarizer must not drift apart again.

    A real bug: the probe wrote `event: field_probe` while the summarizer only
    read `web_vitals`, so the workflow printed "no web_vitals record found" and
    still reported success.
    """

    def test_the_probe_line_is_read_by_the_summarizer(self):
        line = field_sample.record(1, {"LCP": 664, "CLS": 0.03, "FCP": 512, "TTFB": 91})
        metrics = vitals_summary._record(line)
        self.assertIsNotNone(metrics)
        self.assertEqual(metrics, {"LCP": 664, "CLS": 0.03, "FCP": 512, "TTFB": 91})

    def test_five_probe_lines_produce_a_p75(self):
        lines = [
            field_sample.record(index, {"LCP": value, "CLS": 0, "FCP": 120, "TTFB": 50})
            for index, value in enumerate([664, 476, 452, 492, 488], start=1)
        ]
        summary = vitals_summary.summarise(lines)
        self.assertEqual(summary["visits"], 5)
        # Nearest-rank: ceil(0.75 * 5) = 4th value of the sorted five.
        self.assertEqual(summary["metrics"]["LCP"]["p75"], 492)
        self.assertEqual(summary["metrics"]["LCP"]["max"], 664)
        self.assertEqual(summary["metrics"]["LCP"]["p50"], 488)

    def test_the_finishing_line_is_not_counted_as_a_visit(self):
        lines = [
            field_sample.record(1, {"LCP": 500, "CLS": 0, "FCP": 100, "TTFB": 40}),
            '{"event": "field_probe", "finished_at": 1796914060}',
        ]
        summary = vitals_summary.summarise(lines)
        self.assertEqual(summary["visits"], 1)


if __name__ == "__main__":
    unittest.main()
