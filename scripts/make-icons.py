"""Draws the Raocah app icons (opaque PNGs, as iOS requires) with Pillow. Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
import math, os

BONE, INK, DIAMOND, INK3 = (245, 242, 234), (20, 24, 27), (93, 127, 154), (103, 112, 122)

def draw(size, scale=1.0):
    S = 4 * size
    im = Image.new("RGB", (S, S), BONE)
    d = ImageDraw.Draw(im)
    for y in range(S):  # soft dawn gradient from the top
        t = y / S
        c = tuple(int(BONE[i] * (1 - 0.18 * (1 - t)) + (148, 188, 216)[i] * 0.18 * (1 - t)) for i in range(3))
        d.line([(0, y), (S, y)], fill=c)
    u = S / 64 * scale
    ox = oy = S * (1 - scale) / 2
    X = lambda v: ox + v * u
    Y = lambda v: oy + v * u
    d.pieslice([X(16), Y(26), X(48), Y(58)], 180, 360, fill=INK)
    d.line([(X(8), Y(42)), (X(56), Y(42))], fill=INK, width=int(3.4 * u))
    d.line([(X(20), Y(50)), (X(44), Y(50))], fill=INK3, width=int(2.2 * u))
    for a, r0, r1 in [(90, 20, 28), (130, 21, 30), (50, 21, 30), (165, 22, 31), (15, 22, 31)]:
        rad = math.radians(a)
        cx, cy = 32, 42
        p0 = (X(cx + r0 * math.cos(rad) * -1 * -1), Y(cy - r0 * math.sin(rad)))
        p1 = (X(cx + r1 * math.cos(rad)), Y(cy - r1 * math.sin(rad)))
        d.line([p0, p1], fill=DIAMOND, width=int(3.4 * u))
    return im.resize((size, size), Image.LANCZOS)

os.makedirs("public/icons", exist_ok=True)
draw(180, 1.0).save("public/icons/apple-touch-icon.png")
draw(192, 1.0).save("public/icons/icon-192.png")
draw(512, 1.0).save("public/icons/icon-512.png")
draw(512, 0.72).save("public/icons/maskable-512.png")
draw(32, 1.0).save("public/icons/favicon-32.png")
print("icons written")
