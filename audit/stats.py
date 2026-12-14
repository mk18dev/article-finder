"""Statistical helpers for the reproducibility probes.

Small, dependency-free estimators so a reviewer can reopen every interval in
`audit/out/` without installing SciPy:

- Wilson score interval for a proportion (closed form, good at n < 30).
- Percentile bootstrap for a median (deterministic seed).
- Exact two-sided sign test for paired before/after outcomes.
"""

from __future__ import annotations

import math
import random
from typing import Iterable, Sequence

Z_95 = 1.959963984540054


def wilson_interval(successes: int, n: int, z: float = Z_95) -> tuple[float, float]:
    """95% Wilson score interval for `successes / n`; n == 0 is undefined."""
    if n <= 0:
        raise ValueError("n must be positive")
    if not 0 <= successes <= n:
        raise ValueError("successes must be within [0, n]")
    phat = successes / n
    denominator = 1 + z * z / n
    centre = (phat + z * z / (2 * n)) / denominator
    margin = (z / denominator) * math.sqrt(phat * (1 - phat) / n + z * z / (4 * n * n))
    return (max(0.0, centre - margin), min(1.0, centre + margin))


def bootstrap_median_interval(
    values: Sequence[float],
    confidence: float = 0.95,
    resamples: int = 5000,
    seed: int = 20261214,
) -> tuple[float, float]:
    """Percentile bootstrap interval for the median; same seed, same answer."""
    if not values:
        raise ValueError("values must not be empty")
    sample = list(values)
    rng = random.Random(seed)
    medians = []
    for _ in range(resamples):
        draw = [sample[rng.randrange(len(sample))] for _ in sample]
        medians.append(median(draw))
    medians.sort()
    alpha = (1 - confidence) / 2
    low = medians[max(0, int(alpha * resamples) - 1)]
    high = medians[min(resamples - 1, int((1 - alpha) * resamples))]
    return (low, high)


def sign_test_two_sided(improved: int, worsened: int) -> float:
    """Exact two-sided sign test p-value for paired binary outcomes.

    Ties are excluded before the call; `improved + worsened` is the number of
    discordant pairs.
    """
    n = improved + worsened
    if n == 0:
        return 1.0
    tail = sum(math.comb(n, k) for k in range(0, min(improved, worsened) + 1))
    return min(1.0, 2 * tail / (2**n))


def median(values: Iterable[float]) -> float:
    ordered = sorted(values)
    count = len(ordered)
    middle = count // 2
    if count % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2
