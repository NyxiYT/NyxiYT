"""Build assets/header-{dark,light}.svg and assets/avatar.png.

Text is converted to outlines so the header looks the same on every platform.
Font: DM Sans Bold (SIL OFL).

    python tools/build_header.py --display DMSans-Bold.ttf
"""
import argparse
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 880, 140

THEMES = {
    # Colours sit on GitHub's own canvas (#0d1117 / #ffffff); the accent is the night blue of YT Download Manager.
    "dark": {"fg": "#F0F6FC", "accent": "#6E9BFF", "line": "#3D444D"},
    "light": {"fg": "#1F2328", "accent": "#2160E8", "line": "#D1D9E0"},
}


def outline(font, text, size, x, y, tracking=0.0):
    """Return (path d, advance width) for text set at baseline (x, y)."""
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
    cursor = 0.0
    kern = _kerning(font)
    prev = None
    for ch in text:
        name = cmap[ord(ch)]
        if prev is not None:
            cursor += kern.get((prev, name), 0)
        tp = TransformPen(pen, (s, 0, 0, -s, x + cursor * s, y))
        gs[name].draw(tp)
        cursor += gs[name].width + tracking * upm
        prev = name
    return pen.getCommands(), (cursor - tracking * upm) * s


def _kerning(font):
    """Pair kerning from the GPOS PairPos format 1 subtables (enough for a short wordmark)."""
    pairs = {}
    if "GPOS" not in font:
        return pairs
    for lookup in font["GPOS"].table.LookupList.Lookup:
        for st in lookup.SubTable:
            if getattr(st, "ExtensionLookupType", None) == 2:
                st = st.ExtSubTable
            if getattr(st, "Format", None) != 1 or not hasattr(st, "PairSet"):
                continue
            for first, ps in zip(st.Coverage.glyphs, st.PairSet):
                for rec in ps.PairValueRecord:
                    v = getattr(rec.Value1, "XAdvance", 0) if rec.Value1 else 0
                    if v:
                        pairs.setdefault((first, rec.SecondGlyph), v)
    return pairs


def crescent(cx, cy, r, color, mask_id):
    # Outer disc minus an offset disc: a waxing crescent, the one mark of the identity (Nyx: night).
    dx, dy, r2 = r * 0.42, -r * 0.30, r * 0.86
    return (
        f'<mask id="{mask_id}"><rect width="{W}" height="{H}" fill="#fff"/>'
        f'<circle cx="{cx + dx:.1f}" cy="{cy + dy:.1f}" r="{r2:.1f}" fill="#000"/></mask>'
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" mask="url(#{mask_id})"/>'
    )


def build_svg(display, theme):
    c = THEMES[theme]
    base = 86
    word_d, word_w = outline(display, "NyxiYT", 92, 74, base, tracking=-0.035)
    sx = 74 + word_w + 14  # stars just past the wordmark
    rule_y = H - 1.5
    # Plays once on load (rise, then the rule draws); the three stars twinkle slowly. Off for reduced motion.
    style = (
        "<style>"
        ".m{animation:rise .9s cubic-bezier(.22,1,.36,1) both}"
        ".w{animation:rise .9s .12s cubic-bezier(.22,1,.36,1) both}"
        ".r{transform-box:fill-box;transform-origin:left;animation:draw 1.1s .35s cubic-bezier(.22,1,.36,1) both}"
        ".s{animation:tw 5s ease-in-out infinite}.s2{animation-delay:-1.7s}.s3{animation-delay:-3.4s}"
        "@keyframes rise{from{opacity:0;transform:translateY(10px)}}"
        "@keyframes draw{from{transform:scaleX(0)}}"
        "@keyframes tw{0%,100%{opacity:.25}50%{opacity:1}}"
        "@media (prefers-reduced-motion:reduce){*{animation:none!important}}"
        "</style>"
    )
    stars = "".join(
        f'<circle class="s {k}" cx="{x}" cy="{y}" r="{r}" fill="{c["accent"]}"/>'
        for k, x, y, r in (("", sx, 22, 2.2), ("s2", sx + 26, 40, 1.4), ("s3", sx + 50, 14, 1.7))
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
        f'role="img" aria-label="NyxiYT">'
        f"<title>NyxiYT</title>{style}{stars}"
        f'<g class="m">' + crescent(30, base - 33, 26, c["accent"], f"m-{theme}") + "</g>"
        f'<path class="w" d="{word_d}" fill="{c["fg"]}"/>'
        f'<rect x="0" y="{rule_y - 0.5}" width="{W}" height="1" fill="{c["line"]}"/>'
        f'<rect class="r" x="0" y="{rule_y - 1.5}" width="56" height="3" fill="{c["accent"]}"/>'
        "</svg>\n"
    )


def build_avatar(path, size=460):
    from PIL import Image, ImageDraw

    k = 4  # supersample, then downscale for smooth edges
    S = size * k
    img = Image.new("RGB", (S, S), "#0B0E14")
    m = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(m)
    cx, cy, r = S * 0.5, S * 0.5, S * 0.29
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    dx, dy, r2 = r * 0.42, -r * 0.30, r * 0.86
    d.ellipse([cx + dx - r2, cy + dy - r2, cx + dx + r2, cy + dy + r2], fill=0)
    img.paste(Image.new("RGB", (S, S), "#6E9BFF"), mask=m)
    img.resize((size, size), Image.LANCZOS).save(path, optimize=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--display", required=True)
    a = ap.parse_args()
    display = TTFont(a.display)
    out = ROOT / "assets"
    out.mkdir(exist_ok=True)
    for theme in THEMES:
        (out / f"header-{theme}.svg").write_text(build_svg(display, theme), encoding="utf-8", newline="\n")
    build_avatar(out / "avatar.png")


if __name__ == "__main__":
    main()
