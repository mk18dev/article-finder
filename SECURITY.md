# Security Policy

## Supported versions

Only the latest release of `article-finder` receives security fixes.

## Reporting a vulnerability

Email [mk18.dev@gmail.com](mailto:mk18.dev@gmail.com) with the affected
version, a minimal reproduction and the impact you observed. Please do not
open a public issue for an unpatched vulnerability. You will get an
acknowledgement, a fix or a documented reason it is not a vulnerability, and
credit in the release notes if you want it.

The hosted API is public by default with per-instance rate limits; a report
that bypasses the origin check, the request caps or the private-mode key is a
security bug. The skill never contacts Sci-Hub, LibGen or Z-Lib, and a path
that makes it do so is one too.
