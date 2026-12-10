from __future__ import annotations

import json
import unittest

from scripts import vitals_pull


class ExtractTests(unittest.TestCase):
    def test_reads_a_webhook_site_page_of_requests(self):
        payload = {
            "total": 2,
            "data": [
                {"content": '{"event": "web_vitals", "metrics": {"LCP": 2100}}'},
                {"content": '{"event": "web_vitals", "metrics": {"CLS": 0.04}}'},
            ],
        }
        self.assertEqual(
            [json.loads(line)["metrics"] for line in vitals_pull.extract(payload)],
            [{"LCP": 2100}, {"CLS": 0.04}],
        )

    def test_accepts_a_bare_list_and_a_plain_message_field(self):
        payload = [{"message": '{"event": "web_vitals", "metrics": {"INP": 120}}'}]
        self.assertEqual(
            vitals_pull.extract(payload),
            ['{"event": "web_vitals", "metrics": {"INP": 120}}'],
        )

    def test_accepts_a_message_field_with_the_body_already_decoded(self):
        payload = {"records": [{"message": {"event": "web_vitals", "metrics": {"TTFB": 90}}}]}
        self.assertEqual(
            vitals_pull.extract(payload),
            ['{"event": "web_vitals", "metrics": {"TTFB": 90}}'],
        )

    def test_skips_entries_that_carry_no_body(self):
        payload = {"data": [{"content": ""}, {"headers": {}}, "text"]}
        self.assertEqual(vitals_pull.extract(payload), ["text"])

    def test_an_unknown_shape_is_not_an_error_here(self):
        self.assertEqual(vitals_pull.extract({"total": 0}), [])


if __name__ == "__main__":
    unittest.main()

