"""Standard-library HTTP server for the Article Finder dashboard.

The CLI modules and the verification engine are unchanged. This adapter serves
the built React dashboard (``web/dist``) and delegates ``/api`` to
``scripts.web_api``. Any unknown extension-less path falls back to
``index.html`` so hash-free deep links keep working; files under ``/assets``
are served with immutable caching.
"""
from __future__ import annotations

import mimetypes
import os
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from scripts import http_util
from scripts.web_api import handler as APIHandler

ROOT = Path(__file__).resolve().parents[1]
DIST_ENV = "ARTICLE_FINDER_WEB_DIST"

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".wasm": "application/wasm",
    ".map": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".pdf": "application/pdf",
}

SECURITY_HEADERS = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=()"),
    (
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data: blob:; font-src 'self'; "
        "connect-src 'self' https://api.openalex.org; "
        "worker-src 'self' blob:; object-src 'none'; "
        "base-uri 'self'; frame-ancestors 'none'; form-action 'self'; "
        "upgrade-insecure-requests",
    ),
)


def web_root() -> Path:
    """Where the built dashboard lives; the env override keeps tests isolated."""
    override = os.environ.get(DIST_ENV)
    return Path(override).resolve() if override else (ROOT / "web" / "dist")


def content_type_for(path: Path) -> str:
    known = CONTENT_TYPES.get(path.suffix.lower())
    if known:
        return known
    guessed, _ = mimetypes.guess_type(path.name)
    return guessed or "application/octet-stream"


class RequestTimeoutHTTPServer(ThreadingHTTPServer):
    """Bound idle client sockets so slow/incomplete requests cannot pin threads."""

    request_timeout = 10.0

    def __init__(
        self,
        server_address: tuple[str, int],
        RequestHandlerClass: type[BaseHTTPRequestHandler],
        bind_and_activate: bool = True,
        *,
        request_timeout: float | None = None,
    ) -> None:
        if request_timeout is not None:
            self.request_timeout = float(request_timeout)
        super().__init__(server_address, RequestHandlerClass, bind_and_activate)

    def get_request(self) -> tuple[socket.socket, tuple[str, int]]:
        request, client_address = super().get_request()
        request.settimeout(self.request_timeout)
        return request, client_address


class ArticleFinderHandler(APIHandler):
    server_version = "ArticleFinder/1.1.0"
    sys_version = ""

    def _resolve(self, path: str) -> Path | None:
        root = web_root()
        if not root.is_dir():
            return None
        candidate = (root / path.lstrip("/")).resolve()
        if candidate != root and root not in candidate.parents:
            return None
        return candidate

    def _send_file(self, target: Path, head_only: bool = False) -> None:
        try:
            body = target.read_bytes()
        except OSError:
            self._send(404, {"ok": False, "error": "فایل خوانده نشد."})
            return

        suffix = target.suffix.lower()
        if target.name == "index.html":
            cache = "no-store"
        elif "/assets/" in target.as_posix() or suffix in {".woff2", ".woff"}:
            cache = "public, max-age=31536000, immutable"
        else:
            cache = "public, max-age=3600"

        self.send_response(200)
        self.send_header("Content-Type", content_type_for(target))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        for key, value in SECURITY_HEADERS:
            self.send_header(key, value)
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _serve_static(self, head_only: bool = False) -> None:
        path = unquote(urlsplit(self.path).path)
        root = web_root()

        if not root.is_dir():
            self._send(
                503,
                {
                    "ok": False,
                    "error": "داشبورد ساخته نشده است. اول «npm --prefix web run build» را اجرا کن.",
                },
            )
            return

        target = self._resolve(path)
        if target is not None and target.is_file():
            self._send_file(target, head_only=head_only)
            return

        # Files with an extension must exist; only route-like paths fall back
        # to the single-page app entry point.
        if Path(path).suffix == "":
            index = self._resolve("index.html")
            if index is not None and index.is_file():
                self._send_file(index, head_only=head_only)
                return

        self._send(404, {"ok": False, "error": "مسیر پیدا نشد."})

    def do_GET(self) -> None:
        path = urlsplit(self.path).path
        if path == "/api" or path.startswith("/api/"):
            super().do_GET()
            return
        self._serve_static()

    def do_HEAD(self) -> None:
        path = urlsplit(self.path).path
        if path == "/api" or path.startswith("/api/"):
            self._send(405, {"ok": False, "error": "HEAD برای API پشتیبانی نمی‌شود."})
            return
        self._serve_static(head_only=True)


def bind_host() -> str:
    """Bind locally by default; exposing the dev server requires explicit opt-in."""
    return os.environ.get("HOST", "127.0.0.1")


def main() -> None:
    try:
        port = int(os.environ.get("PORT", "8000"))
    except ValueError as exc:
        raise SystemExit("PORT must be an integer") from exc
    if not 1 <= port <= 65535:
        raise SystemExit("PORT must be between 1 and 65535")

    # Apply server-only budgets at startup; importing this module must not
    # mutate the CLI retrieval policy.
    http_util.TIMEOUT = int(os.environ.get("ARTICLE_FINDER_HTTP_TIMEOUT", "8"))
    http_util.RETRIES = int(os.environ.get("ARTICLE_FINDER_HTTP_RETRIES", "1"))
    if http_util.TIMEOUT < 1 or http_util.RETRIES < 1:
        raise SystemExit("ARTICLE_FINDER_HTTP_TIMEOUT and ARTICLE_FINDER_HTTP_RETRIES must be positive")

    host = bind_host()
    server = RequestTimeoutHTTPServer((host, port), ArticleFinderHandler)
    server.daemon_threads = True
    server.request_queue_size = 64
    if not web_root().is_dir():
        print(
            "Dashboard build missing: run `npm --prefix web install && npm --prefix web run build`.",
            flush=True,
        )
    print(f"Article Finder listening on {host}:{port}", flush=True)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
