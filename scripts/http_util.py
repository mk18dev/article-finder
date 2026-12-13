#!/usr/bin/env python3
"""Fail-closed HTTPS helpers for remote metadata and open-access PDFs.

Only public HTTPS destinations on port 443 are accepted. TLS certificate
verification is always enabled. Redirect destinations are checked again.
Every resolved address is checked and the validated public IP is pinned at
connection time while TLS SNI and certificate verification use the original
hostname. Redirect destinations are resolved and pinned independently.
"""
from __future__ import annotations

import contextlib
import http.client
import ipaddress
import json
import os
import socket
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any, cast

MAILTO = os.environ.get("ARTICLE_FINDER_MAILTO", "").strip()
TIMEOUT = 30
RETRIES = 3
MAX_BYTES = 80 * 1024 * 1024
CHUNK = 1 << 16
DNS_TIMEOUT = 5
_DNS_SLOTS = threading.BoundedSemaphore(4)
DNS_WAIT = 10.0
# Crossref answers a burst of parallel queries with 429 even from one polite
# client. Keep a small per-host ceiling so a single process does not trip that
# limit while several papers are searched at once.
HOST_LIMITS = {"api.crossref.org": 2, "api.openalex.org": 2}
HOST_WAIT = 15.0
_HOST_SLOTS: dict[str, threading.BoundedSemaphore] = {}
_HOST_SLOTS_LOCK = threading.Lock()
# ORCHIDv2 identifiers are not globally reachable even though some Python
# ipaddress versions classify them as global and non-reserved.
_NON_GLOBAL_SPECIAL_NETWORKS = (ipaddress.ip_network("2001:20::/28"),)
_UA = f"article-finder/1.1 (mailto:{MAILTO})" if MAILTO else "article-finder/1.1"


@contextlib.contextmanager
def _host_slot(host: str) -> Iterator[None]:
    """Bound concurrent requests per remote host, not per caller."""
    host = host.lower()
    limit = HOST_LIMITS.get(host)
    if not limit:
        yield
        return
    with _HOST_SLOTS_LOCK:
        slot = _HOST_SLOTS.setdefault(host, threading.BoundedSemaphore(limit))
    if not slot.acquire(timeout=min(HOST_WAIT, float(TIMEOUT) * 2)):
        raise TimeoutError(f"{host} is busy")
    try:
        yield
    finally:
        slot.release()


def retry_delay(exc: urllib.error.HTTPError, attempt: int) -> float:
    """Honor Retry-After when the upstream sends it; otherwise back off."""
    raw = ""
    try:
        if exc.headers is not None:
            raw = str(exc.headers.get("Retry-After", ""))
    except (AttributeError, TypeError):
        raw = ""
    try:
        delay = float(raw)
    except (TypeError, ValueError):
        delay = 2 ** attempt
    return max(0.2, min(3.0, delay))


def redact_url(url: str) -> str:
    """Redact credential-like query values before URLs enter reports or logs."""
    try:
        parsed = urllib.parse.urlsplit(str(url))
        sensitive = {
            "access_token", "api_key", "apikey", "auth", "authorization",
            "credential", "email", "key", "password", "secret", "signature",
            "sig", "token", "code", "x-amz-credential", "x-amz-signature",
            "x-goog-signature",
        }
        query = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
        def is_sensitive(name: str) -> bool:
            key = name.casefold().replace("-", "_")
            return key in sensitive or any(
                part in key for part in (
                    "token", "key", "auth", "secret", "password",
                    "signature", "credential", "email", "code",
                )
            )
        safe_query = urllib.parse.urlencode([
            (name, "[REDACTED]" if is_sensitive(name) else value)
            for name, value in query
        ])
        if parsed.username is not None or parsed.password is not None:
            host = parsed.hostname
            if not host:
                return "[invalid URL]"
            authority = f"[{host}]" if ":" in host else host
            if parsed.port is not None:
                authority = f"{authority}:{parsed.port}"
            parsed = parsed._replace(netloc=authority)
        return urllib.parse.urlunsplit(parsed._replace(query=safe_query, fragment=""))
    except (TypeError, ValueError):
        return "[invalid URL]"


def _getaddrinfo_bounded(host: str) -> list[tuple[Any, ...]]:
    """Resolve DNS with a hard wait bound and a bounded daemon-worker pool."""
    if not _DNS_SLOTS.acquire(timeout=DNS_WAIT):
        raise TimeoutError("DNS resolver capacity is exhausted")
    result: dict[str, Any] = {}
    completed = threading.Event()

    def resolve() -> None:
        try:
            result["infos"] = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        except Exception as exc:
            result["error"] = exc
        finally:
            completed.set()
            _DNS_SLOTS.release()

    worker = threading.Thread(target=resolve, name="article-finder-dns", daemon=True)
    try:
        worker.start()
    except RuntimeError:
        _DNS_SLOTS.release()
        raise
    if not completed.wait(DNS_TIMEOUT):
        # A stuck system resolver cannot be killed safely. Its slot remains
        # occupied until it exits, bounding the number of stuck resolver threads.
        raise TimeoutError(f"DNS resolution exceeded {DNS_TIMEOUT} seconds")
    if "error" in result:
        raise result["error"]
    return cast("list[tuple[Any, ...]]", result["infos"])


def _resolve_public_addresses(host: str) -> tuple[str, ...]:
    try:
        infos = _getaddrinfo_bounded(host)
    except TimeoutError as exc:
        raise ValueError(f"DNS resolution timed out for destination host: {host}") from exc
    except OSError as exc:
        raise ValueError(f"unable to resolve destination host: {host}") from exc
    raw_addresses = tuple(dict.fromkeys(
        item[4][0].split("%", 1)[0] for item in infos
    ))
    if not raw_addresses:
        raise ValueError("destination host has no addresses")
    validated = []
    for raw_address in raw_addresses:
        try:
            address = ipaddress.ip_address(raw_address)
        except ValueError as exc:
            raise ValueError("destination resolved to an invalid IP address") from exc
        if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped:
            address = address.ipv4_mapped
        # ``is_global`` alone is not a sufficient egress policy: some
        # special-purpose IPv6 ranges (including the well-known NAT64
        # translation prefix) and multicast addresses can still report
        # ``is_global=True``. Reject those classes explicitly as well.
        in_non_global_special_range = any(
            address.version == network.version and address in network
            for network in _NON_GLOBAL_SPECIAL_NETWORKS
        )
        if (not address.is_global or address.is_reserved or address.is_multicast
                or in_non_global_special_range):
            raise ValueError(f"non-public or special-purpose destination IP is blocked: {address}")
        validated.append(str(address))
    return tuple(dict.fromkeys(validated))


def validate_remote_url(url: str) -> str:
    """Return a normalised URL only when every resolved address is public."""
    if not isinstance(url, str) or not url or len(url) > 4096:
        raise ValueError("URL is empty or too long")
    try:
        parsed = urllib.parse.urlsplit(url)
        host = parsed.hostname
        port = parsed.port
    except ValueError as exc:
        raise ValueError("malformed URL") from exc
    if parsed.scheme.lower() != "https" or not host:
        raise ValueError("only absolute HTTPS URLs are allowed")
    if parsed.username is not None or parsed.password is not None:
        raise ValueError("credentials in URLs are not allowed")
    if port not in (None, 443):
        raise ValueError("only HTTPS port 443 is allowed")
    try:
        ipaddress.ip_address(host)
        host = host.lower()
    except ValueError:
        host = host.rstrip(".").encode("idna").decode("ascii").lower()
    if not host or host == "localhost" or host.endswith(".localhost"):
        raise ValueError("local hostnames are not allowed")
    _resolve_public_addresses(host)
    netloc = f"[{host}]" if ":" in host else host
    return urllib.parse.urlunsplit(parsed._replace(netloc=netloc, fragment=""))


class _PinnedHTTPSConnection(http.client.HTTPSConnection):
    """HTTPS connection that dials only previously validated public IPs."""

    _tunnel_host: str | None
    source_address: tuple[str, int] | None
    _context: ssl.SSLContext

    def __init__(self, host: str, *, pinned_addresses: tuple[str, ...], **kwargs: Any) -> None:
        self._pinned_addresses = pinned_addresses
        super().__init__(host, **kwargs)

    def connect(self) -> None:
        if self._tunnel_host:
            raise OSError("HTTPS proxy tunneling is disabled")
        last_error: OSError | None = None
        for address in self._pinned_addresses:
            sock = None
            try:
                sock = socket.create_connection(
                    (address, self.port), self.timeout, self.source_address
                )
                self.sock = self._context.wrap_socket(sock, server_hostname=self.host)
                return
            except OSError as exc:
                if sock is not None:
                    sock.close()
                last_error = exc
        if last_error:
            raise last_error
        raise OSError("no validated public destination addresses")


class _PinnedHTTPSHandler(urllib.request.HTTPSHandler):
    _context: ssl.SSLContext

    def https_open(self, req: urllib.request.Request) -> Any:
        host = urllib.parse.urlsplit(req.full_url).hostname
        if not host:
            raise ValueError("HTTPS request has no hostname")
        addresses = _resolve_public_addresses(host)
        return self.do_open(
            lambda connection_host, **kwargs: _PinnedHTTPSConnection(
                connection_host, pinned_addresses=addresses, **kwargs
            ),
            req,
            context=self._context,
        )


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    max_redirections = 5
    max_repeats = 5

    def redirect_request(self, req: Any, fp: Any, code: int, msg: str,
                         headers: Any, newurl: str) -> urllib.request.Request:
        checked = validate_remote_url(newurl)
        redirected = super().redirect_request(req, fp, code, msg, headers, checked)
        if redirected is None:
            raise urllib.error.HTTPError(newurl, code, "redirect rejected", headers, fp)
        return redirected


def _request(url: str, headers: dict[str, str] | None = None) -> urllib.request.Request:
    merged = {"User-Agent": _UA}
    merged.update(headers or {})
    return urllib.request.Request(url, headers=merged)


def _open(url: str, headers: dict[str, str] | None = None) -> Any:
    # Bound the host before DNS validation: a burst must not exhaust the
    # resolver pool, and the slot key is not used for any security decision.
    host = urllib.parse.urlsplit(url).hostname or ""
    with _host_slot(host):
        checked = validate_remote_url(url)
        # Do not inherit proxy environment variables: the proxy would own DNS
        # resolution and could bypass the destination-IP checks above.
        opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}),
            _SafeRedirectHandler(),
            _PinnedHTTPSHandler(context=ssl.create_default_context()),
        )
        response = opener.open(_request(checked, headers), timeout=TIMEOUT)
    validate_remote_url(response.geturl())
    return response


@dataclass(frozen=True)
class FetchResponse:
    body: bytes
    final_url: str
    content_type: str


def _retryable_network_error(exc: BaseException) -> bool:
    reason = getattr(exc, "reason", None)
    transient = (TimeoutError, socket.timeout, ConnectionError)
    return isinstance(exc, transient) or isinstance(reason, transient)


def fetch_response(url: str, headers: dict[str, str] | None = None) -> FetchResponse:
    """Fetch a bounded response and retain its final URL and untrusted content type."""
    attempt = 0
    while True:
        try:
            with _open(url, headers) as response:
                body = _read_capped(response)
                return FetchResponse(
                    body=body,
                    final_url=response.geturl(),
                    content_type=str(response.headers.get("Content-Type", "")),
                )
        except urllib.error.HTTPError as exc:
            rate_limited = exc.code in (429, 503)
            limit = max(RETRIES, 3) if exc.code == 429 else RETRIES
            if rate_limited and attempt + 1 < limit:
                time.sleep(retry_delay(exc, attempt))
                attempt += 1
                continue
            raise
        except (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError) as exc:
            if not _retryable_network_error(exc) or attempt + 1 >= RETRIES:
                raise
            time.sleep(2 ** attempt)
            attempt += 1


def fetch_json(url: str, headers: dict[str, str] | None = None) -> Any:
    return json.loads(fetch_response(url, headers).body)


def fetch_bytes(url: str, headers: dict[str, str] | None = None) -> bytes:
    return fetch_response(url, headers).body


def _read_capped(stream: Any) -> bytes:
    buffer = bytearray()
    while True:
        chunk = stream.read(min(CHUNK, MAX_BYTES + 1 - len(buffer)))
        if not chunk:
            break
        buffer.extend(chunk)
        if len(buffer) > MAX_BYTES:
            raise ValueError(f"response larger than {MAX_BYTES} bytes")
    return bytes(buffer)
