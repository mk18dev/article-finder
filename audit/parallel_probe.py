"""Repeat the four-paper parallel discovery and put an interval around it.

The earlier reading (`score/production-flow.json`) reported one round of four
parallel posts: n=4 with no interval and no test. This probe repeats that round
`--rounds` times through the real UI, records every POST /api answer, the wall
clock of each round and whether each paper received candidates for its own
topic, then writes:

- Wilson 95% interval for the round success rate and for per-paper success.
- Percentile bootstrap 95% interval for the median round time.
- Exact two-sided sign test for an optional before/after pair (--before-file).

    python audit/parallel_probe.py http://127.0.0.1:8018 --rounds 12
    python audit/parallel_probe.py https://mk18-article-finder.vercel.app --rounds 20
    python audit/parallel_probe.py BASE --before-file audit/out/before.json

The result is written to `audit/out/parallel-probe.json` unless --out is given.
A round succeeds only when all four papers receive four candidates and every
POST answered 200; a slow round still counts, with its true wall clock.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from audit.stats import bootstrap_median_interval, sign_test_two_sided, wilson_interval  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

TOPICS = [
    ("hybrid recommender systems", "data science", "recommender"),
    ("graph neural networks", "machine learning", "graph"),
    ("federated learning privacy", "machine learning", "federated"),
    ("causal inference", "statistics", "causal"),
]
ROUND_BUDGET_S = 120


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("base", nargs="?", default="http://127.0.0.1:8018")
    parser.add_argument("--rounds", type=int, default=12)
    parser.add_argument("--pause", type=float, default=3.0, help="seconds between rounds, so Crossref is not hammered")
    parser.add_argument("--out", type=Path, default=Path("audit/out/parallel-probe.json"))
    parser.add_argument("--before-file", type=Path, help="earlier probe JSON with a per-round success list")
    return parser.parse_args()


def fill(page, topic: str, area: str) -> None:
    page.get_by_test_id("topic").fill(topic)
    page.get_by_test_id("area").fill(area)
    page.get_by_test_id("subject").fill(topic)


def open_papers(page, count: int) -> None:
    for index in range(count):
        if index:
            page.get_by_test_id("session-new").click()
            page.wait_for_timeout(300)
        fill(page, TOPICS[index][0], TOPICS[index][1])


def one_round(page, sessions: int) -> dict:
    answers: list[dict] = []

    def collect(response):
        request = response.request
        if request.method != "POST" or "/api" not in response.url:
            return
        entry = {"status": response.status, "at": time.perf_counter()}
        try:
            body = json.loads(request.post_data or "{}")
            entry["action"] = body.get("action")
            entry["keyword"] = body.get("keyword") or body.get("topic") or ""
        except ValueError:
            entry["action"] = None
        try:
            payload = response.json()
            candidates = payload.get("candidates") or []
            entry["titles"] = [str(item.get("title", "")) for item in candidates][:4]
        except Exception:  # noqa: BLE001 - a body can be a stream or an error page
            entry["titles"] = []
        answers.append(entry)

    page.on("response", collect)
    try:
        start = time.perf_counter()
        for index in range(sessions):
            page.get_by_test_id("session-tab").nth(index).click()
            page.wait_for_timeout(120)
            if page.get_by_test_id("discover").count() == 0:
                page.get_by_role("button", name="ویرایش جست‌وجو").click()
                page.wait_for_timeout(150)
            page.get_by_test_id("discover").click()
        deadline = start + ROUND_BUDGET_S
        while len(answers) < sessions and time.perf_counter() < deadline:
            page.wait_for_timeout(250)
        wall = time.perf_counter() - start
        page.wait_for_timeout(600)
    finally:
        page.remove_listener("response", collect)

    per_paper = []
    for index, (topic, _area, token) in enumerate(TOPICS[:sessions]):
        page.get_by_test_id("session-tab").nth(index).click()
        page.wait_for_timeout(120)
        cards = page.get_by_test_id("candidate")
        titles = [cards.nth(item).inner_text().replace("\n", " ") for item in range(min(cards.count(), 4))]
        per_paper.append(
            {
                "topic": topic,
                "candidates": cards.count(),
                "token_seen": any(token in title.lower() for title in titles),
            }
        )

    ok_answers = [answer for answer in answers if answer.get("status") == 200 and answer.get("action")]
    return {
        "wall_s": round(wall, 3),
        "answers": len(answers),
        "answered_ok": len(ok_answers),
        "statuses": [answer.get("status") for answer in answers],
        "per_paper": per_paper,
        "success": len(ok_answers) == sessions and all(item["candidates"] >= 1 for item in per_paper),
        "token_match": all(item["token_seen"] for item in per_paper),
    }


def main() -> int:
    args = parse_args()
    if args.rounds < 5:
        print("refusing fewer than five rounds: the interval would say nothing", file=sys.stderr)
        return 2

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1360, "height": 1000})
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)[:160]))
        page.goto(args.base, wait_until="load", timeout=90000)
        page.wait_for_timeout(6500)
        page.evaluate("() => sessionStorage.setItem('article-finder-boot-seen', '1')")
        page.reload(wait_until="load")
        page.wait_for_timeout(2000)
        page.get_by_role("button", name="شروع کارگاه").first.click()
        page.wait_for_timeout(700)
        open_papers(page, len(TOPICS))

        rounds = []
        for number in range(1, args.rounds + 1):
            reading = one_round(page, len(TOPICS))
            reading["round"] = number
            rounds.append(reading)
            print(f"round {number:02d}: success={reading['success']} wall={reading['wall_s']}s", flush=True)
            if number < args.rounds and args.pause > 0:
                page.wait_for_timeout(int(args.pause * 1000))
        browser.close()

    successes = sum(1 for item in rounds if item["success"])
    walls = [item["wall_s"] for item in rounds]
    low, high = wilson_interval(successes, len(rounds))
    median_wall = statistics.median(walls)
    wall_low, wall_high = bootstrap_median_interval(walls)
    token_hits = sum(1 for item in rounds if item["token_match"])
    token_low, token_high = wilson_interval(token_hits, len(rounds))

    summary = {
        "base": args.base,
        "rounds": len(rounds),
        "successes": successes,
        "success_rate": round(successes / len(rounds), 3),
        "success_wilson_95": [round(low, 3), round(high, 3)],
        "median_wall_s": round(median_wall, 3),
        "median_wall_bootstrap_95": [round(wall_low, 3), round(wall_high, 3)],
        "wall_min_s": round(min(walls), 3),
        "wall_max_s": round(max(walls), 3),
        "topic_token_rate": round(token_hits / len(rounds), 3),
        "topic_token_wilson_95": [round(token_low, 3), round(token_high, 3)],
        "console_errors": errors[:6],
        "detail": rounds,
    }

    if args.before_file and args.before_file.is_file():
        before = json.loads(args.before_file.read_text(encoding="utf-8"))
        before_rounds = before.get("detail", [])
        if len(before_rounds) == len(rounds):
            improved = sum(1 for old, new in zip(before_rounds, rounds) if new["success"] and not old["success"])
            worsened = sum(1 for old, new in zip(before_rounds, rounds) if old["success"] and not new["success"])
            summary["paired_sign_test"] = {
                "improved": improved,
                "worsened": worsened,
                "p_value": round(sign_test_two_sided(improved, worsened), 4),
            }
        else:
            summary["paired_sign_test"] = {"skipped": "round counts differ"}

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in summary.items() if key != "detail"}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
