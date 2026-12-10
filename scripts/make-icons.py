"""Builds every brand asset from the traced mark. Run: python3 scripts/trace-logo.py && python3 scripts/make-icons.py
Writes public/favicon.svg and the opaque PNG icons (as iOS requires) in public/icons."""
import json, os, re
from PIL import Image, ImageDraw

BONE, INK = (245, 242, 234), (20, 24, 27)
here = os.path.dirname(__file__)
L = json.load(open(os.path.join(here, "logo-path.json")))
W, H, D = L["w"], L["h"], L["d"]
subs = [[tuple(map(float, p.split())) for p in s.split("L")] for s in (t[1:] for t in D.split("Z") if t)]

def svg_mark(box, frac, bg=True, rx=0):
    """Mark centred in a box x box canvas, spanning `frac` of its width."""
    k = box * frac / W
    tx, ty = (box - W * k) / 2, (box - H * k) / 2
    r = f'<rect width="{box}" height="{box}" rx="{rx}" fill="#f5f2ea"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {box} {box}">{r}<path transform="translate({tx:.2f} {ty:.2f}) scale({k:.5f})" fill="#14181b" fill-rule="evenodd" d="{D}"/></svg>\n'

def png(size, frac):
    S = size * 4
    k = S * frac / W
    tx, ty = (S - W * k) / 2, (S - H * k) / 2
    # even-odd fill via XOR of polygon masks
    mask = Image.new("1", (S, S), 0)
    for s in subs:
        layer = Image.new("1", (S, S), 0)
        ImageDraw.Draw(layer).polygon([(tx + x * k, ty + y * k) for x, y in s], fill=1)
        mask = Image.composite(Image.new("1", (S, S), 1), Image.new("1", (S, S), 0), Image.eval(mask.convert("L"), lambda v: v).point(lambda v: 255 if v else 0).convert("1")) if False else Image.fromarray(__import__("numpy").bitwise_xor(__import__("numpy").array(mask), __import__("numpy").array(layer)))
    im = Image.new("RGB", (S, S), BONE)
    im.paste(Image.new("RGB", (S, S), INK), mask=mask.convert("L"))
    return im.resize((size, size), Image.LANCZOS)

os.makedirs("public/icons", exist_ok=True)
open("public/favicon.svg", "w").write(svg_mark(64, 0.78, True, 14))
png(180, 0.74).save("public/icons/apple-touch-icon.png")
png(192, 0.76).save("public/icons/icon-192.png")
png(512, 0.76).save("public/icons/icon-512.png")
png(512, 0.5).save("public/icons/maskable-512.png")
png(32, 0.84).save("public/icons/favicon-32.png")
# Component path for src/ui/kit.tsx (square viewBox, mark centred)
print("icons written")
