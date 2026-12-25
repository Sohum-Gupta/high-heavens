"""Draws mac/icon.png: one shield, half Norse and half Greek, split by a bolt.

python3 mac/icon.py <folder with crest-norse-1.png and crest-greek-1.png>
They are the large originals of web/art/ui/crest-*.webp.
Needs Pillow, numpy and scipy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = Path(__file__).parent
ART = Path(sys.argv[1])
N = 1024
BIG = N * 4


def shape(draw):
    """A mask drawn four times too large, so that its edges are smooth."""
    mask = Image.new("L", (BIG, BIG))
    draw(ImageDraw.Draw(mask))
    return mask.resize((N, N), Image.LANCZOS)


def rounded():
    """Apple's grid: 824 of 1024 points."""
    box = [100 * 4, 100 * 4, 924 * 4, 924 * 4]
    return shape(lambda d: d.rounded_rectangle(box, 186 * 4, fill=255))


def crest(name, size):
    art = Image.open(ART / f"{name}-1.png").convert("RGB")
    a = np.asarray(art).astype(int)
    corner = a[4:24, 4:24].reshape(-1, 3).mean(0)
    seen = abs(a - corner).sum(2) > 90
    rows, columns = np.where(seen.sum(1) > 20)[0], np.where(seen.sum(0) > 20)[0]
    box = (columns[0], rows[0], columns[-1] + 1, rows[-1] + 1)
    return art.crop(box).resize((size, size), Image.LANCZOS)


# The bolt's corners, from the top, on the finished picture.
BOLT = [(604, 134), (352, 552), (488, 552), (412, 890), (684, 442), (540, 442)]
BOLT_MIDDLE = [(604, 134), (516, 497), (412, 890)]


def glow(mask, color, blur, strength=1.0):
    soft = mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(255, int(v * strength)))
    layer = Image.new("RGBA", (N, N), color + (0,))
    layer.putalpha(soft)
    return layer


def bolt_face(mask):
    """Chiselled gold: it rises from every edge to a ridge, lit from the left and above."""
    h = distance_transform_edt(np.asarray(mask) > 127)
    dy, dx = np.gradient(gaussian_filter(h, 1.6))
    light = np.clip(0.56 + dx * 0.34 + dy * 0.2, 0, 1)
    stops = np.array([[104, 52, 10], [190, 116, 32], [240, 178, 70], [255, 222, 140], [255, 250, 226]])
    at = np.linspace(0, 1, len(stops))
    face = np.stack([np.interp(light, at, stops[:, c]) for c in range(3)], 2)
    out = Image.fromarray(face.astype("uint8")).convert("RGBA")
    out.putalpha(mask)
    return out


tile = rounded()
yy, xx = np.mgrid[0:N, 0:N]
far = np.clip(np.hypot(xx - 512, yy - 470) / 560, 0, 1)[..., None]
base = np.array([58, 88, 150]) * (1 - far) ** 1.2 + np.array([9, 14, 34]) * (1 - (1 - far) ** 1.2)
icon = Image.fromarray(base.astype("uint8")).convert("RGBA")

# The two halves of the shield meet behind the bolt.
SIZE = 716
at = (N - SIZE) // 2
round_ = shape(lambda d: d.ellipse([(at + 5) * 4, (at + 5) * 4, (at + SIZE - 5) * 4, (at + SIZE - 5) * 4], fill=255))
left = shape(lambda d: d.polygon([(0, 0)] + [(x * 4, y * 4) for x, y in [(650, 0)] + BOLT_MIDDLE + [(380, N)]] + [(0, BIG)], fill=255))
icon.alpha_composite(glow(ImageChops.offset(round_, 0, 14), (0, 0, 0), 22, 0.85))
shield = Image.new("RGB", (N, N))
shield.paste(crest("crest-greek", SIZE), (at, at))
norse = Image.new("RGB", (N, N))
norse.paste(crest("crest-norse", SIZE).point(lambda v: min(255, int(v * 1.25 + 8))), (at, at))
shield.paste(norse, (0, 0), left)
shield.putalpha(round_)
icon.alpha_composite(shield)

bolt = shape(lambda d: d.polygon([(x * 4, y * 4) for x, y in BOLT], fill=255))
rim = bolt.filter(ImageFilter.MaxFilter(17))
icon.alpha_composite(glow(rim, (120, 190, 255), 26, 1.5))
icon.alpha_composite(glow(rim, (8, 12, 30), 3, 1.0))
icon.alpha_composite(bolt_face(bolt))

# A fine edge of light around the tile, and its shadow.
inner = tile.filter(ImageFilter.GaussianBlur(3))
edge = ImageChops.multiply(tile, inner.point(lambda v: 255 - v)).point(lambda v: min(255, v))
icon.alpha_composite(glow(edge, (170, 205, 255), 0.5, 0.8))
icon.putalpha(tile)
out = Image.new("RGBA", (N, N))
out.alpha_composite(glow(ImageChops.offset(tile, 0, 10), (0, 0, 0), 10, 0.35))
out.alpha_composite(icon)
out.save(HERE / "icon.png")
