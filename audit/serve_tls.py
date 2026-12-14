"""Serve the built dashboard over TLS so Safari/WebKit can load it locally.

`scripts/serve.py` sends `Content-Security-Policy: upgrade-insecure-requests`,
which is right in production but makes WebKit rewrite every local request to
https and fail on a plain-http origin. This wrapper serves the same handler with
a throwaway self-signed certificate so the three-engine audit runs against the
same headers production sends.

    python audit/serve_tls.py 8443
"""

import datetime
import ssl
import sys
import tempfile
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

HERE = Path(__file__).resolve()
for candidate in (HERE.parents[1],):
    if (candidate / "scripts" / "serve.py").is_file():
        sys.path.insert(0, str(candidate))
        break
else:
    raise SystemExit("cannot find scripts/serve.py: run this from inside the repository")

from scripts.serve import ArticleFinderHandler, RequestTimeoutHTTPServer, web_root  # noqa: E402


def certificate(directory: Path) -> tuple[Path, Path]:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "127.0.0.1")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=7))
        .add_extension(
            x509.SubjectAlternativeName([x509.DNSName("localhost"), x509.IPAddress(__import__("ipaddress").ip_address("127.0.0.1"))]),
            critical=False,
        )
        .sign(key, hashes.SHA256())
    )
    cert_path = directory / "cert.pem"
    key_path = directory / "key.pem"
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    key_path.write_bytes(
        key.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.TraditionalOpenSSL,
            serialization.NoEncryption(),
        )
    )
    return cert_path, key_path


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8443
    holder = Path(tempfile.mkdtemp(prefix="article-finder-tls-"))
    cert_path, key_path = certificate(holder)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert_path, key_path)
    server = RequestTimeoutHTTPServer(("127.0.0.1", port), ArticleFinderHandler)
    server.daemon_threads = True
    server.socket = context.wrap_socket(server.socket, server_side=True)
    if not web_root().is_dir():
        print("Dashboard build missing: run `npm --prefix web run build`.", flush=True)
    print(f"Article Finder (TLS) listening on https://127.0.0.1:{port}", flush=True)
    try:
        server.serve_forever(poll_interval=0.5)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
