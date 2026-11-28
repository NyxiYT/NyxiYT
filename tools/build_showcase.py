"""Build assets/ytdm.webp from two YT Download Manager screenshots (yt-download-manager/docs/images).

    python tools/build_showcase.py download-video.jpg app-window.png
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
GAP, RADIUS, SS = 20, 14, 4


def rounded(img, r):
    big = Image.new("L", (img.width * SS, img.height * SS), 0)
    ImageDraw.Draw(big).rounded_rectangle([0, 0, big.width - 1, big.height - 1], r * SS, fill=255)
    out = img.convert("RGBA")
    out.putalpha(big.resize(img.size, Image.LANCZOS))
    return out


def main(player_path, app_path):
    player = Image.open(player_path).convert("RGB")
    app = Image.open(app_path).convert("RGB")
    h = player.height
    app = app.resize((round(app.width * h / app.height), h), Image.LANCZOS)
    canvas = Image.new("RGBA", (player.width + GAP + app.width, h), (0, 0, 0, 0))
    canvas.alpha_composite(rounded(player, RADIUS), (0, 0))
    canvas.alpha_composite(rounded(app, RADIUS), (player.width + GAP, 0))
    canvas.save(ROOT / "assets" / "ytdm.webp", "WEBP", quality=84, method=6)


if __name__ == "__main__":
    main(*sys.argv[1:3])
