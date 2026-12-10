from __future__ import annotations

import io
import json
import os
import unittest
from contextlib import redirect_stdout

from scripts import vitals_summary as summary


def line(metrics: dict, **extra) -> str:
    record = {"event": "web_vitals", "metrics": metrics, "drained": True}
    record.update(extra)
    return json.dumps(record)


class SummariseTests(unittest.TestCase):
    def test_uses_nearest_rank_p75_and_reports_each_count(self):
        lines = [
            line({"LCP": 1000}),
            line({"LCP": 2000}),
            line({"LCP": 3000}),
            line({"LCP": 4000}),
        ]
        result = summary.summarise(lines)
        self.assertEqual(result["visits"], 4)
        # Nearest rank for four values is ceil(0.75*4)=3, so 3000, not an
        # interpolated 3250.
        self.assertEqual(result["metrics"]["LCP"], {
            "count": 4, "p50": 2000.0, "p75": 3000.0, "min": 1000.0, "max": 4000.0,
        })

    def test_ignores_anything_that_is_not_a_vitals_record(self):
        lines = [
            "",
            "not json",
            json.dumps({"event": "api_request", "status": 200}),
            json.dumps({"event": "web_vitals", "metrics": "bad"}),
            json.dumps([1, 2, 3]),
            line({"CLS": 0.1}),
        ]
        result = summary.summarise(lines)
        self.assertEqual(result["visits"], 1)
        self.assertEqual(list(result["metrics"]), ["CLS"])

    def test_unwraps_a_log_drain_message_field(self):
        wrapped = json.dumps({
            "message": line({"INP": 180, "LCP": 2400}),
            "level": "info",
        })
        result = summary.summarise([wrapped])
        self.assertEqual(result["visits"], 1)
        self.assertEqual(result["metrics"]["INP"]["p75"], 180.0)

    def test_drops_negative_and_non_numeric_values_without_dropping_the_visit(self):
        result = summary.summarise([line({"LCP": -5, "CLS": 0.2, "INP": "fast"})])
        self.assertEqual(result["visits"], 1)
        self.assertEqual(list(result["metrics"]), ["CLS"])

    def test_empty_input_says_so(self):
        result = summary.summarise([])
        self.assertEqual(result["visits"], 0)
        self.assertEqual(summary.render_text(result), "no web_vitals record found")


class CommandTests(unittest.TestCase):
    def test_prints_a_table_by_default(self):
        path = "web_vitals.jsonl"
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(line({"LCP": 1200}) + "\n")
        try:
            buffer = io.StringIO()
            with redirect_stdout(buffer):
                code = summary.main([path])
        finally:
            os.unlink(path)
        self.assertEqual(code, 0)
        output = buffer.getvalue()
        self.assertIn("visits: 1", output)
        self.assertIn("LCP", output)

    def test_json_flag_prints_the_same_numbers(self):
        path = "web_vitals.json"
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(line({"TTFB": 300}) + "\n")
        try:
            buffer = io.StringIO()
            with redirect_stdout(buffer):
                summary.main([path, "--json"])
        finally:
            os.unlink(path)
        parsed = json.loads(buffer.getvalue())
        self.assertEqual(parsed["metrics"]["TTFB"]["p75"], 300.0)


if __name__ == "__main__":
    unittest.main()
