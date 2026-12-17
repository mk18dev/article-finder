#!/usr/bin/env python3
"""File or update the incident issue when the production probe fails.

The workflow used to do this in shell, and it failed: `gh label create` and
`gh issue create` ran inside a `run: |` block where one bad argument kills the
step while the job still reports the probe failure twice. This module keeps the
HTTP calls and the decision in Python, so the logic is unit-tested and the
workflow only passes it the run details.

    python -m scripts.uptime_incident --base-url URL --run-url URL --sha SHA

It reads `GH_TOKEN` from the environment and only talks to the GitHub API.
"""
from __future__ import annotations

import argparse
import http.client
import json
import os
import urllib.error

API = "https://api.github.com"
LABEL = "uptime"


def plan(open_issue: int | None, base_url: str, run_url: str, sha: str, when: str) -> tuple[str, dict[str, object]]:
    """Return the request path and body for the incident report.

    One open issue per incident, not one per failing run: a repeated failure
    becomes a comment on the issue that already exists.
    """
    body = (
        f"The probe of `{base_url}` failed.\n\n"
        f"- Run: {run_url}\n"
        f"- Commit: `{sha}`\n"
        f"- Time: {when}\n"
    )
    if open_issue is None:
        return (
            "/issues",
            {
                "title": f"Production probe failed: {base_url}",
                "body": body,
                "labels": [LABEL],
            },
        )
    return (f"/issues/{open_issue}/comments", {"body": body})


def call(method: str, path: str, payload: dict[str, object] | None = None) -> object:
    """One GitHub API call over a fixed host, with no redirect following.

    `http.client` is used on purpose: `urllib` would follow a `30x` to another
    host and bandit flags it (B310). The host is a constant, so there is nothing
    dynamic to validate, unlike the vitals sink.
    """
    repo = os.environ["GITHUB_REPOSITORY"]
    token = os.environ["GH_TOKEN"]
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    connection = http.client.HTTPSConnection("api.github.com", timeout=30)
    try:
        connection.request(
            method,
            f"/repos/{repo}{path}",
            body=body,
            headers={
                "Authorization": f"Bearer {token}",
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json",
                # http.client sends no User-Agent of its own, and the API
                # answers a request without one with 403 before it looks at
                # the token. That is how this alert failed silently for weeks
                # while the workflow reported a second, unrelated failure.
                "User-Agent": "article-finder-uptime",
            },
        )
        response = connection.getresponse()
        raw = response.read()
        if response.status >= 400:
            raise urllib.error.HTTPError(
                f"{API}/repos/{repo}{path}",
                response.status,
                f"{response.reason}: {raw.decode('utf-8', 'replace')[:300]}",
                response.headers,
                None,
            )
        return json.loads(raw or b"null")
    finally:
        connection.close()


def open_incident() -> int | None:
    found = call("GET", f"/issues?labels={LABEL}&state=open&per_page=10")
    if isinstance(found, list):
        for item in found:
            if isinstance(item, dict) and "pull_request" not in item:
                return int(item["number"])
    return None


def ensure_label() -> None:
    try:
        call("POST", "/labels", {"name": LABEL, "color": "B60205", "description": "Production probe failure"})
    except urllib.error.HTTPError as error:
        # 422 means it already exists, which is the normal case.
        if error.code != 422:
            raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--run-url", required=True)
    parser.add_argument("--sha", required=True)
    parser.add_argument("--when", default="")
    args = parser.parse_args()

    ensure_label()
    path, body = plan(open_incident(), args.base_url, args.run_url, args.sha, args.when)
    result = call("POST", path, body)
    number = (result or {}).get("number") if isinstance(result, dict) else None
    print(f"incident recorded via {path} (#{number})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
