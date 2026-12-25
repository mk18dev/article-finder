from pathlib import Path
import json
import sys
import unittest


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import serve


class ReleaseVersionTests(unittest.TestCase):
    def test_canonical_version_is_one_one_three(self):
        version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        self.assertEqual(version, "1.1.3")

    def test_specialized_skills_match_canonical_version(self):
        version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        skill_files = sorted((ROOT / "skills").rglob("SKILL.md"))
        self.assertGreaterEqual(len(skill_files), 9)
        for path in skill_files:
            with self.subTest(path=str(path.relative_to(ROOT))):
                self.assertIn(version, path.read_text(encoding="utf-8"))

    def test_runtime_and_user_facing_versions_match(self):
        version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        paths = (
            "README.md",
            "SKILL.md",
            "web/package.json",
            "scripts/web_api.py",
            "scripts/serve.py",
            "tests/test_http_server.py",
            ".github/workflows/tests.yml",
            "CHANGELOG.md",
            "references/evidence-records.md",
        )
        for relative in paths:
            with self.subTest(path=relative):
                content = (ROOT / relative).read_text(encoding="utf-8")
                self.assertIn(version, content)
                self.assertNotIn("1.3.0", content)
        changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
        self.assertIn("## [1.1.3]", changelog)
        self.assertNotIn("## [1.2.0]", changelog)
        self.assertNotIn("## [1.3.0]", changelog)


class SecurityHeaderTests(unittest.TestCase):
    """The two servers must not drift: local serve.py and Vercel's config."""

    def test_vercel_sends_the_same_security_headers_as_the_local_server(self):
        config = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
        catch_all = next(
            block for block in config["headers"] if block["source"] == "/(.*)"
        )
        deployed = {item["key"]: item["value"] for item in catch_all["headers"]}
        local = dict(serve.SECURITY_HEADERS)
        self.assertEqual(sorted(local), sorted(deployed), "header names differ")
        for name, value in local.items():
            with self.subTest(header=name):
                self.assertEqual(deployed[name], value)

    def test_the_policy_blocks_scripts_and_frames(self):
        policy = dict(serve.SECURITY_HEADERS)["Content-Security-Policy"]
        for directive in (
            "default-src 'self'",
            "script-src 'self'",
            "object-src 'none'",
            "frame-ancestors 'none'",
            "base-uri 'self'",
        ):
            with self.subTest(directive=directive):
                self.assertIn(directive, policy)
        # 'unsafe-inline' for scripts would make the policy decorative.
        self.assertNotIn("script-src 'self' 'unsafe-inline'", policy)


if __name__ == "__main__":
    unittest.main()
