#!/usr/bin/env python3
"""Render a repository's README banner and link card from two JSON files.

The look is the family style: ink field, one turquoise signal, a faint grid, a
symmetric wave and a glow, with poster type and a few slow loops drawn in SMIL
so they still move when the file is opened as an image.

    python palette/brand.py                      # write both SVGs in place
    python palette/brand.py --site               # write the GitHub Pages showcase
    python palette/brand.py --png preview.png    # plus a screenshot of the banner
    python palette/brand.py --root PATH          # render another repository

Output is deterministic: same tokens, same bytes.
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import tempfile
import xml.etree.ElementTree as ET  # nosec B405 - parses our own markup only
from html import escape as escape_html
from pathlib import Path

BANNER = (880, 230)
SOCIAL = (1200, 630)
HERE = Path(__file__).resolve().parent


def load(root: Path) -> tuple[dict[str, object], dict[str, object]]:
    tokens = json.loads((root / "palette" / "tokens.json").read_text(encoding="utf-8"))
    project = json.loads((root / "palette" / "project.json").read_text(encoding="utf-8"))
    for name, data in (("tokens.json", tokens), ("project.json", project)):
        if not isinstance(data, dict):
            raise ValueError(f"{name} must be an object")
    return tokens, project


def version(root: Path, tokens: dict[str, object]) -> str:
    return (root / str(tokens.get("version_source", "VERSION"))).read_text(encoding="utf-8").strip()


def colors(tokens: dict[str, object]) -> dict[str, str]:
    palette = tokens["palette"]
    assert isinstance(palette, dict)
    return {name: str(entry["hex"]) for name, entry in palette.items() if isinstance(entry, dict)}


def font(tokens: dict[str, object], key: str) -> str:
    families = tokens["font"][key]  # type: ignore[index]
    assert isinstance(families, list)
    return ", ".join(f"'{name}'" if " " in str(name) else str(name) for name in families)


def face(root: Path, filename: str, family: str) -> str:
    """One woff2, inline, so the poster type looks the same on every machine."""
    path = root / "palette" / "fonts" / filename
    if not path.exists():
        return ""
    body = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"  @font-face {{ font-family: '{family}'; src: url(data:font/woff2;base64,{body}) format('woff2'); }}\n"


def stylesheet(root: Path) -> str:
    return (
        "  <style>\n"
        + face(root, "latin-display.woff2", "PosterLatin")
        + face(root, "fa-display.woff2", "PosterPersian")
        + "  </style>\n"
    )


def defs(colors: dict[str, str], step: int) -> str:
    return f"""  <defs>
    <radialGradient id="glow" cx="0.14" cy="0.35" r="0.62">
      <stop offset="0" stop-color="{colors["signal"]}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="{colors["signal"]}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sweep" x1="0" x2="1">
      <stop offset="0" stop-color="{colors["signal"]}" stop-opacity="0"/>
      <stop offset="0.5" stop-color="{colors["signal"]}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="{colors["signal"]}" stop-opacity="0"/>
    </linearGradient>
    <pattern id="grid" width="{step}" height="{step}" patternUnits="userSpaceOnUse">
      <path d="M {step} 0 L 0 0 0 {step}" fill="none" stroke="{colors["paper"]}" stroke-opacity="0.035" stroke-width="1"/>
    </pattern>
  </defs>
"""


def wave(width: int, mid: float, amplitude: float, wavelength: float, phase: float) -> str:
    points: list[str] = []
    for x in range(0, width + 1, 4):
        envelope = math.exp(-(((x - width / 2) / (width * 0.32)) ** 2))
        y = mid + amplitude * envelope * math.sin((x - width / 2) / wavelength + phase)
        points.append(f"{x} {y:.1f}")
    return "M " + " L ".join(points)


def traces(width: int, colors: dict[str, str], animated: bool) -> str:
    """Three circuit lines with dashes that keep walking."""
    rows = ((64, 0.10), (170, 0.08), (206, 0.07))
    markup = ""
    for index, (y, alpha) in enumerate(rows):
        d = f"M 0 {y} H {width * 0.3} L {width * 0.36} {y - 16} H {width * 0.62} L {width * 0.68} {y} H {width}"
        dash = (
            '<animate attributeName="stroke-dashoffset" values="0;-96" dur="7s" '
            'repeatCount="indefinite"/>' if animated else ""
        )
        markup += (
            f'  <path d="{d}" fill="none" stroke="{colors["signal"]}" stroke-opacity="{alpha}" '
            f'stroke-width="1.2" stroke-dasharray="10 6" stroke-dashoffset="0">{dash}</path>\n'
        )
    return markup


def emblem(root: Path, project: dict[str, object], cx: float, cy: float, radius: float,
           colors: dict[str, str]) -> str:
    """Two official modes: a monogram tile, or an image the project already has."""
    mark = project.get("emblem")
    mode = str((mark or {}).get("mode", "monogram")) if isinstance(mark, dict) else "monogram"
    size = radius * 2
    tile = (
        f'  <rect x="{cx - radius}" y="{cy - radius}" width="{size}" height="{size}" '
        f'rx="{radius * 0.34}" fill="{colors["paper"]}" fill-opacity="0.04"/>\n'
        f'  <rect x="{cx - radius}" y="{cy - radius}" width="{size}" height="{size}" '
        f'rx="{radius * 0.34}" fill="none" stroke="{colors["signal"]}" stroke-opacity="0.35" stroke-width="1.4"/>\n'
    )
    if mode == "image" and isinstance(mark, dict) and mark.get("path"):
        body = base64.b64encode((root / str(mark["path"])).read_bytes()).decode("ascii")
        suffix = str(mark["path"]).rsplit(".", 1)[-1].lower()
        mime = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp"}.get(suffix, "image/png")
        return tile + (
            f'  <image x="{cx - radius * 0.72}" y="{cy - radius * 0.72}" width="{radius * 1.44}" '
            f'height="{radius * 1.44}" href="data:{mime};base64,{body}"/>\n'
        )
    if mode == "none":
        return ""
    wordmark = project["wordmark"]
    assert isinstance(wordmark, dict)
    letters = f"{str(wordmark['lead'])[0]}{str(wordmark['accent'])[0]}".upper()
    return tile + (
        f'  <text x="{cx}" y="{cy + radius * 0.3}" text-anchor="middle" font-family="PosterLatin" '
        f'font-size="{radius * 0.82:.0f}" fill="{colors["signal"]}">{letters}</text>\n'
    )


def mark_text(project: dict[str, object]) -> tuple[str, str]:
    wordmark = project["wordmark"]
    assert isinstance(wordmark, dict)
    return str(wordmark["lead"]).upper(), str(wordmark["accent"]).upper()


def banner_svg(root: Path, tokens: dict[str, object], project: dict[str, object]) -> str:
    palette = colors(tokens)
    voice = project["voice"]
    assert isinstance(voice, dict)
    maker = voice["maker"]
    assert isinstance(maker, dict)
    lead, accent = mark_text(project)
    width, height = BANNER
    latin = font(tokens, "latin")
    persian = font(tokens, "fa")
    version_label = version(root, tokens)
    caption = str(voice.get("banner_en", voice["definition_en"]))
    animated = bool(project.get("animation", True))

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">
  <title id="title">{lead} {accent}</title>
  <desc id="desc">{voice["tagline_fa"]} - v{version_label}</desc>
{stylesheet(root)}{defs(palette, 40)}  <rect width="{width}" height="{height}" rx="20" fill="{palette["ink"]}"/>
  <rect width="{width}" height="{height}" rx="20" fill="url(#grid)"/>
  <rect width="{width}" height="{height}" rx="20" fill="url(#glow)"><animate attributeName="opacity" values="0.55;1;0.55" dur="7s" repeatCount="indefinite"/></rect>
{traces(width, palette, animated)}{emblem(root, project, 88, 104, 44, palette)}  <text x="152" y="100" font-family="PosterLatin, {latin}" font-size="44" letter-spacing="0.5"><tspan fill="{palette["paper"]}">{lead}</tspan><tspan fill="{palette["signal"]}"> {accent}</tspan></text>
  <text x="154" y="124" font-family="PosterLatin, {latin}" font-size="10" letter-spacing="3.4" fill="{palette["muted"]}">{caption.upper()}</text>
  <text x="828" y="96" text-anchor="start" direction="rtl" font-family="PosterPersian, {persian}" font-size="30" fill="{palette["paper"]}">{voice["tagline_fa"]}</text>
  <text x="828" y="126" text-anchor="start" direction="rtl" font-family="PosterPersian, {persian}" font-size="13" fill="{palette["muted"]}">{voice["subtitle_fa"]}</text>
  <path d="M 152 152 L 828 152" stroke="{palette["paper"]}" stroke-opacity="0.09" stroke-width="1" stroke-dasharray="18 8"><animate attributeName="stroke-dashoffset" values="0;-104" dur="9s" repeatCount="indefinite"/></path>
  <rect x="-160" y="0" width="160" height="{height}" fill="url(#sweep)"><animate attributeName="x" values="-160;{width}" dur="11s" repeatCount="indefinite"/></rect>
  <circle cx="20" cy="203" r="2.6" fill="{palette["signal"]}"><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.45;0.5;0.95;1" dur="3.6s" repeatCount="indefinite"/></circle>
  <text x="30" y="207" font-family="PosterLatin, {latin}" font-size="10" letter-spacing="1.6" fill="{palette["muted"]}">V{version_label}</text>
  <text x="828" y="207" text-anchor="end" font-family="PosterLatin, {latin}" font-size="10" letter-spacing="3" fill="{palette["muted"]}">{str(maker["lead"]).upper()} {str(maker["name"]).upper()}</text>
</svg>
"""


def social_svg(root: Path, tokens: dict[str, object], project: dict[str, object]) -> str:
    palette = colors(tokens)
    voice = project["voice"]
    assert isinstance(voice, dict)
    maker = voice["maker"]
    assert isinstance(maker, dict)
    lead, accent = mark_text(project)
    width, height = SOCIAL
    latin = font(tokens, "latin")
    persian = font(tokens, "fa")
    version_label = version(root, tokens)
    animated = bool(project.get("animation", True))

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">
  <title id="title">{lead} {accent}</title>
  <desc id="desc">{voice["tagline_fa"]} - {voice["definition_en"]}</desc>
{stylesheet(root)}{defs(palette, 56)}  <rect width="{width}" height="{height}" fill="{palette["ink"]}"/>
  <rect width="{width}" height="{height}" fill="url(#grid)"/>
  <rect width="{width}" height="{height}" fill="url(#glow)"><animate attributeName="opacity" values="0.55;1;0.55" dur="8s" repeatCount="indefinite"/></rect>
{traces(width, palette, animated)}{emblem(root, project, 144, 150, 72, palette)}  <text x="248" y="150" font-family="PosterLatin, {latin}" font-size="92" letter-spacing="0.5"><tspan fill="{palette["paper"]}">{lead}</tspan></text>
  <text x="252" y="240" font-family="PosterLatin, {latin}" font-size="92" letter-spacing="0.5" fill="{palette["signal"]}">{accent}</text>
  <text x="256" y="278" font-family="PosterLatin, {latin}" font-size="14" letter-spacing="3.6" fill="{palette["muted"]}">{str(voice.get("banner_en", voice["definition_en"])).upper()}</text>
  <text x="1128" y="132" text-anchor="start" direction="rtl" font-family="PosterPersian, {persian}" font-size="26" fill="{palette["muted"]}">{voice["subtitle_fa"]}</text>
  <text x="1128" y="330" text-anchor="start" direction="rtl" font-family="PosterPersian, {persian}" font-size="58" fill="{palette["paper"]}">{voice["tagline_fa"]}</text>
  <text x="1128" y="384" text-anchor="start" direction="rtl" font-family="PosterPersian, {persian}" font-size="20" fill="{palette["muted"]}">{voice["definition_fa"]}</text>
  <path d="M 96 452 L 1128 452" stroke="{palette["paper"]}" stroke-opacity="0.09" stroke-width="1" stroke-dasharray="18 8"><animate attributeName="stroke-dashoffset" values="0;-104" dur="9s" repeatCount="indefinite"/></path>
  <text x="96" y="512" font-family="PosterLatin, {latin}" font-size="13" letter-spacing="3.4" fill="{palette["muted"]}">{str(maker["lead"]).upper()}</text>
  <text x="96" y="548" font-family="PosterLatin, {latin}" font-size="22" letter-spacing="2" fill="{palette["paper"]}">{str(maker["name"]).upper()}</text>
  <g>
    <rect x="1004" y="500" width="124" height="46" rx="23" fill="none" stroke="{palette["signal"]}" stroke-opacity="0.35"/>
    <text x="1066" y="530" text-anchor="middle" direction="rtl" font-family="PosterPersian, {persian}" font-size="18" fill="{palette["signal"]}">{voice["motto_fa"]}</text>
  </g>
  <rect x="-200" y="0" width="200" height="{height}" fill="url(#sweep)"><animate attributeName="x" values="-200;{width}" dur="12s" repeatCount="indefinite"/></rect>
  <text x="1128" y="592" text-anchor="end" font-family="PosterLatin, {latin}" font-size="13" letter-spacing="2" fill="{palette["muted"]}">V{version_label}</text>
</svg>
"""


def write_assets(root: Path) -> tuple[Path, Path]:
    tokens, project = load(root)
    markup = (("banner.svg", banner_svg(root, tokens, project)), ("social.svg", social_svg(root, tokens, project)))
    for name, svg in markup:
        try:
            ET.fromstring(svg)
        except ET.ParseError as error:
            raise SystemExit(f"{name} is not well-formed XML: {error}")
    folder = root / str(tokens["assets"]["banner"])  # type: ignore[index]
    folder = folder.parent
    folder.mkdir(parents=True, exist_ok=True)
    for name, svg in markup:
        (folder / name).write_text(svg, encoding="utf-8", newline="\n")
    return folder / "banner.svg", folder / "social.svg"


SITE_TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · {tagline_en}</title>
<style>
  :root {{
    --ink: {ink};
    --paper: {paper};
    --signal: {signal};
    --muted: {muted};
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    background: var(--ink);
    color: var(--paper);
    font-family: {latin};
    line-height: 1.6;
  }}
  main {{ width: min(880px, calc(100% - 48px)); margin: 0 auto; padding: 56px 0 72px; }}
  img.banner {{ display: block; width: 100%; height: auto; border-radius: 14px; }}
  h1 {{ margin: 40px 0 8px; font-size: clamp(2.2rem, 7vw, 4rem); line-height: 1.05; letter-spacing: -0.02em; }}
  h1 span {{ color: var(--signal); }}
  .tag {{ margin: 0 0 28px; color: var(--muted); font-size: 1.05rem; }}
  .defs {{ display: grid; gap: 18px; margin: 0 0 40px; }}
  .defs p {{ margin: 0; }}
  .defs .fa {{ direction: rtl; text-align: right; font-family: {fa}; }}
  h2 {{ margin: 0 0 14px; font-size: 0.8rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--muted); font-weight: 600; }}
  .swatches {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 0 0 44px; }}
  .swatch {{ border: 1px solid rgb(247 247 247 / 12%); border-radius: 10px; overflow: hidden; }}
  .swatch .chip {{ height: 72px; }}
  .swatch .meta {{ padding: 9px 11px; font-size: 0.78rem; color: var(--muted); }}
  .swatch .meta b {{ display: block; color: var(--paper); font-weight: 600; }}
  footer {{ border-top: 1px solid rgb(247 247 247 / 12%); padding-top: 22px; display: flex; flex-wrap: wrap; gap: 10px 22px; font-size: 0.92rem; }}
  a {{ color: var(--signal); text-decoration: none; }}
  a:hover {{ text-decoration: underline; }}
  .version {{ color: var(--muted); }}
  @media (max-width: 560px) {{ .swatches {{ grid-template-columns: repeat(2, 1fr); }} }}
</style>
</head>
<body>
<main>
  <img class="banner" src="brand/banner.svg" alt="{title} banner">
  <h1>{lead}<span>{accent}</span></h1>
  <p class="tag">{tagline_fa} · {tagline_en}</p>
  <div class="defs">
    <p>{definition_en}</p>
    <p class="fa" lang="fa" dir="rtl">{definition_fa}</p>
  </div>
  <h2>Palette</h2>
  <div class="swatches">
{swatches}
  </div>
  <footer>
{links}
    <span class="version">v{version}</span>
  </footer>
</main>
</body>
</html>
"""


def site_page(root: Path) -> str:
    """The small showcase page that GitHub Pages serves, built from the tokens."""
    tokens, project = load(root)
    palette = tokens["palette"]
    voice = project["voice"]
    wordmark = project["wordmark"]
    swatches = "\n".join(
        '    <div class="swatch"><div class="chip" style="background:{hex}"></div>'
        '<div class="meta"><b>{name}</b>{hex}</div></div>'.format(
            hex=palette[key]["hex"], name=key
        )
        for key in ("ink", "paper", "signal", "muted")
    )
    home = str(project.get("home", "")).rstrip("/")
    links = ""
    if home:
        links = "\n".join(
            f'    <a href="{escape_html(home + path)}">{label}</a>'
            for path, label in (
                ("", "GitHub repository"),
                ("/blob/main/README.md", "README"),
                ("/blob/main/README.fa.md", "README (فارسی)"),
                ("/blob/main/LICENSE", "MIT license"),
            )
        )
    return SITE_TEMPLATE.format(
        title=escape_html(f"{wordmark['lead']} {wordmark['accent']}"),
        lead=escape_html(str(wordmark["lead"])),
        accent=escape_html(str(wordmark["accent"])),
        tagline_en=escape_html(str(voice["banner_en"])),
        tagline_fa=escape_html(str(voice["subtitle_fa"])),
        definition_en=escape_html(str(voice["definition_en"])),
        definition_fa=escape_html(str(voice["definition_fa"])),
        ink=palette["ink"]["hex"],
        paper=palette["paper"]["hex"],
        signal=palette["signal"]["hex"],
        muted=palette["muted"]["hex"],
        latin=", ".join(tokens["font"]["latin"]),
        fa=", ".join(tokens["font"]["fa"]),
        swatches=swatches,
        links=links,
        version=version(root, tokens),
    )


def rasterise(svg_path: Path, png_path: Path, width: int, height: int, scale: float) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        raise SystemExit("rasterise needs playwright: pip install playwright && playwright install chromium")
    html = (
        "<!doctype html><meta charset='utf-8'>"
        "<style>html,body{margin:0;background:transparent}"
        f"img{{display:block;width:{width}px;height:{height}px}}</style>"
        f"<img src='{svg_path.name}'>"
    )
    with tempfile.TemporaryDirectory() as folder:
        page_path = Path(folder) / "page.html"
        page_path.write_text(html, encoding="utf-8")
        (Path(folder) / svg_path.name).write_bytes(svg_path.read_bytes())
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=scale)
            page.goto(page_path.as_uri())
            page.screenshot(path=str(png_path), omit_background=True)
            browser.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=str(HERE.parent), help="repository that holds palette/ and VERSION")
    parser.add_argument("--png", metavar="PATH", help="also write a preview PNG of the banner")
    parser.add_argument("--social", metavar="PATH", help="also write a preview PNG of the link card")
    parser.add_argument("--site", action="store_true", help="write docs/index.html for GitHub Pages")
    parser.add_argument("--site-check", action="store_true", help="exit 1 if docs/index.html is stale")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve()
    if args.site or args.site_check:
        page = site_page(root)
        target = root / "docs" / "index.html"
        if args.site_check:
            current = target.read_text(encoding="utf-8") if target.exists() else ""
            if current != page:
                print("docs/index.html is stale; run python palette/brand.py --site")
                return 1
            print("docs/index.html matches the tokens")
            return 0
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(page, encoding="utf-8", newline="\n")
        print(f"wrote {target.relative_to(root)}")
        return 0
    banner, social = write_assets(root)
    print(f"wrote {banner.relative_to(root)}")
    if args.png:
        rasterise(banner, Path(args.png), *BANNER, 2)
        print(f"wrote {args.png}")
    if args.social:
        rasterise(social, Path(args.social), *SOCIAL, 1)
        print(f"wrote {args.social}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
