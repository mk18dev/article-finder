from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from audit.stats import bootstrap_median_interval, median, sign_test_two_sided, wilson_interval  # noqa: E402


class WilsonIntervalTest(unittest.TestCase):
    def test_six_of_six_stays_wide(self):
        low, high = wilson_interval(6, 6)
        self.assertAlmostEqual(low, 0.6097, places=3)
        self.assertEqual(high, 1.0)

    def test_zero_of_six(self):
        low, high = wilson_interval(0, 6)
        self.assertEqual(low, 0.0)
        self.assertAlmostEqual(high, 0.390, places=3)

    def test_rejects_impossible_counts(self):
        with self.assertRaises(ValueError):
            wilson_interval(0, 0)
        with self.assertRaises(ValueError):
            wilson_interval(7, 6)


class BootstrapMedianTest(unittest.TestCase):
    def test_interval_brackets_the_median_and_repeats(self):
        values = [4.0, 4.1, 4.4, 4.8, 5.2, 5.9, 6.1, 7.0]
        low, high = bootstrap_median_interval(values)
        self.assertLessEqual(low, median(values))
        self.assertGreaterEqual(high, median(values))
        self.assertEqual((low, high), bootstrap_median_interval(values))

    def test_rejects_empty(self):
        with self.assertRaises(ValueError):
            bootstrap_median_interval([])


class SignTestTest(unittest.TestCase):
    def test_four_to_zero_is_not_significant_at_six(self):
        self.assertAlmostEqual(sign_test_two_sided(4, 0), 0.125, places=6)

    def test_no_discordant_pairs(self):
        self.assertEqual(sign_test_two_sided(0, 0), 1.0)

    def test_large_gap_is_significant(self):
        self.assertLess(sign_test_two_sided(12, 0), 0.001)


class MedianTest(unittest.TestCase):
    def test_odd_and_even(self):
        self.assertEqual(median([3, 1, 2]), 2)
        self.assertEqual(median([4, 1, 3, 2]), 2.5)


if __name__ == "__main__":
    unittest.main()
