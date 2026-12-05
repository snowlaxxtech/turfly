"""Generate the Turfly vector brand system from the self-hosted Hanken Grotesk font."""
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "public/fonts/hanken-grotesk-latin.woff2"
OUT = ROOT / "public/brand"
OUT.mkdir(parents=True, exist_ok=True)

font = TTFont(FONT)
font = instantiateVariableFont(font, {"wght": 700}, inplace=True)
glyph_set = font.getGlyphSet()
cmap = font.getBestCmap()
upem = font["head"].unitsPerEm
size = 76
scale = size / upem
baseline = 82
x = 122
word_paths = []
for char in "Turfly":
    glyph_name = cmap[ord(char)]
    pen = SVGPathPen(glyph_set)
    glyph_set[glyph_name].draw(pen)
    word_paths.append(
        f'<path d="{pen.getCommands()}" transform="translate({x:.3f} {baseline}) scale({scale:.6f} {-scale:.6f})"/>'
    )
    x += font["hmtx"][glyph_name][0] * scale
word_width = x - 122

PRIMARY_INK = "#0a1f16"
PAPER = "#f4f1e7"
DEEP = "#002619"
LIME = "#c9f16c"
ORBIT = "#f4f1e7"


def mark(fill_tile: str = "url(#tile)", t: str = "url(#lime)", orbit: str = ORBIT, dot: str = LIME) -> str:
    return f"""<rect x="12" y="16" width="88" height="88" rx="26" fill="{fill_tile}"/>
  <path d="M35 42h44M57 42v42" stroke="{t}" stroke-width="12" stroke-linecap="round"/>
  <path d="M31 85c20 15 52 8 61-17" fill="none" stroke="{orbit}" stroke-width="4" stroke-linecap="round" opacity=".86"/>
  <circle cx="93" cy="67" r="4.5" fill="{dot}"/>"""


def defs() -> str:
    return f"""<defs>
    <linearGradient id="tile" x1="16" y1="12" x2="98" y2="108" gradientUnits="userSpaceOnUse">
      <stop stop-color="#003d2a"/><stop offset="1" stop-color="{DEEP}"/>
    </linearGradient>
    <linearGradient id="lime" x1="42" y1="32" x2="82" y2="94" gradientUnits="userSpaceOnUse">
      <stop stop-color="#d6ff64"/><stop offset="1" stop-color="#a9e63d"/>
    </linearGradient>
  </defs>"""


def lockup(text_fill: str, tile: str, t: str, orbit: str, dot: str, name: str) -> None:
    paths = "\n    ".join(word_paths)
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 120" role="img" aria-labelledby="title desc">
  <title id="title">Turfly</title>
  <desc id="desc">Turfly wordmark with a lime T and flight path in a deep pitch-green tile.</desc>
  {defs()}
  {mark(tile, t, orbit, dot)}
  <g fill="{text_fill}" fill-rule="nonzero">
    {paths}
  </g>
</svg>
"""
    (OUT / name).write_text(svg, encoding="utf-8")


lockup(PRIMARY_INK, "url(#tile)", "url(#lime)", ORBIT, LIME, "turfly-lockup.svg")
lockup(PAPER, PAPER, DEEP, "#1e5b43", LIME, "turfly-lockup-inverse.svg")
lockup("#000000", "none", "#000000", "#000000", "#000000", "turfly-lockup-mono.svg")

# Standalone mark and inverse mark.
for name, tile, t, orbit, dot in [
    ("turfly-mark.svg", "url(#tile)", "url(#lime)", ORBIT, LIME),
    ("turfly-mark-inverse.svg", PAPER, DEEP, "#1e5b43", LIME),
    ("turfly-mark-mono.svg", "none", "#000000", "#000000", "#000000"),
]:
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 112" role="img" aria-labelledby="title desc">
  <title id="title">Turfly mark</title>
  <desc id="desc">A deep pitch-green tile with a lime T and a flight path.</desc>
  {defs()}
  {mark(tile, t, orbit, dot)}
</svg>
"""
    (OUT / name).write_text(svg, encoding="utf-8")

# 16px-safe favicon: strip the orbit and reduce stroke complexity.
favicon = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-labelledby="title">
  <title id="title">Turfly</title>
  <defs><linearGradient id="tile" x1="8" y1="6" x2="56" y2="60" gradientUnits="userSpaceOnUse"><stop stop-color="#003d2a"/><stop offset="1" stop-color="{DEEP}"/></linearGradient><linearGradient id="lime" x1="18" y1="14" x2="46" y2="52" gradientUnits="userSpaceOnUse"><stop stop-color="#d6ff64"/><stop offset="1" stop-color="#a9e63d"/></linearGradient></defs>
  <rect x="4" y="4" width="56" height="56" rx="17" fill="url(#tile)"/>
  <path d="M18 20h28M32 20v30" stroke="url(#lime)" stroke-width="8" stroke-linecap="round"/>
  <circle cx="48" cy="46" r="3" fill="{LIME}"/>
</svg>
"""
(OUT / "turfly-favicon.svg").write_text(favicon, encoding="utf-8")

# Stacked lockup for square placements.
stacked_paths = []
x = 0
for char in "Turfly":
    glyph_name = cmap[ord(char)]
    pen = SVGPathPen(glyph_set)
    glyph_set[glyph_name].draw(pen)
    stacked_paths.append(
        f'<path d="{pen.getCommands()}" transform="translate({x:.3f} 0) scale({scale:.6f} {-scale:.6f})"/>'
    )
    x += font["hmtx"][glyph_name][0] * scale
stacked = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 230" role="img" aria-labelledby="title">
  <title id="title">Turfly</title>
  {defs()}
  <g transform="translate(104 6)">{mark()}</g>
  <g transform="translate({(320 - word_width) / 2:.3f} 210)" fill="{PRIMARY_INK}" fill-rule="nonzero">
    {''.join(stacked_paths)}
  </g>
</svg>
"""
(OUT / "turfly-lockup-stacked.svg").write_text(stacked, encoding="utf-8")

# Open Graph composition. Headline uses a system sans; the logo is outlined.
og = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop stop-color="#002619"/><stop offset="1" stop-color="#0f2b20"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <g transform="translate(72 64) scale(1.55)">{mark()}</g>
  <g transform="translate(72 250)" fill="{PAPER}" font-family="Arial, sans-serif">
    <text font-size="78" font-weight="700" letter-spacing="-3">Run the venue.</text>
    <text y="96" font-size="78" font-weight="700" letter-spacing="-3">Keep the night.</text>
    <text y="158" font-size="28" fill="#a9b2a8">Branded booking site, live calendar and one calm console.</text>
  </g>
  <text x="72" y="548" fill="#c9f16c" font-family="Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="3">BOOKTURFLY.IN</text>
</svg>
"""
(OUT / "turfly-og.svg").write_text(og, encoding="utf-8")

print(f"Wrote brand assets to {OUT}")
