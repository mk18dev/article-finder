"""Tests that hold the README pair to the tree.

The first holds the pages to the tree. The second proves the first one can
actually fail, so a green run means something. The third runs the same rules
from the command line, with the exit codes CI reads.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "palette"))

from contract import Contract  # noqa: E402


class ReadmeTests(unittest.TestCase):
    def test_the_repository_passes_every_rule(self):
        self.assertEqual(Contract(root=ROOT).problems(), [])

    def test_a_stale_count_is_reported(self):
        actual = Contract(root=ROOT).counted()
        with tempfile.TemporaryDirectory() as folder:
            copy = Path(folder)
            for name in ("VERSION", "palette/tokens.json", "README.fa.md", "tests/test_readme.py"):
                (copy / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(ROOT / name, copy / name)
            page = (ROOT / "README.md").read_text(encoding="utf-8")
            wrong = re.sub(r"(\|[^|\n]*?Tests\s*\|\s*)\d+", rf"\g<1>{actual + 1}", page)
            (copy / "README.md").write_text(wrong, encoding="utf-8")
            problems = Contract(root=copy).problems()
        self.assertTrue(any(f"Status row says {actual + 1}" in problem for problem in problems), problems)

    def test_the_command_line_passes_here_and_fails_on_a_stale_count(self):
        cli = ROOT / "palette" / "contract.py"
        clean = subprocess.run(
            [sys.executable, str(cli), "--root", str(ROOT)],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
        )
        self.assertEqual(clean.returncode, 0, clean.stdout + clean.stderr)
        self.assertIn(f"OK: {Contract(root=ROOT).counted()} tests", clean.stdout)
        machine = subprocess.run(
            [sys.executable, str(cli), "--root", str(ROOT), "--json"],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
        )
        self.assertEqual(machine.returncode, 0, machine.stdout + machine.stderr)
        report = json.loads(machine.stdout)
        self.assertTrue(report["ok"])
        self.assertEqual(report["problems"], [])
        with tempfile.TemporaryDirectory() as folder:
            copy = Path(folder) / "repo"
            shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns(".git", "__pycache__", "*.pyc"))
            page = (copy / "README.md").read_text(encoding="utf-8")
            actual = Contract(root=copy).counted()
            (copy / "README.md").write_text(
                re.sub(r"(\|[^|\n]*?Tests\s*\|\s*)\d+", rf"\g<1>{actual + 3}", page), encoding="utf-8"
            )
            dirty = subprocess.run(
                [sys.executable, str(cli), "--root", str(copy)],
                stdin=subprocess.DEVNULL,
                capture_output=True,
                text=True,
            )
        self.assertEqual(dirty.returncode, 1, dirty.stdout + dirty.stderr)
        self.assertIn("Status row says", dirty.stdout)


if __name__ == "__main__":
    unittest.main()
