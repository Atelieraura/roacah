"""Traces the brand mark (scripts/logo-source.png) into a clean vector path.
Run: python3 scripts/trace-logo.py  -> writes scripts/logo-path.json (viewBox + path data)."""
import cv2, json, numpy as np, os
here = os.path.dirname(__file__)
im = cv2.imread(os.path.join(here, "logo-source.png"), cv2.IMREAD_GRAYSCALE)
im = cv2.GaussianBlur(im, (0, 0), 2.2)
_, m = cv2.threshold(im, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
cs, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
keep = [i for i, c in enumerate(cs) if cv2.contourArea(c) > 300]
xs, ys = [], []
for i in keep:
    p = cs[i][:, 0, :]; xs += [p[:, 0].min(), p[:, 0].max()]; ys += [p[:, 1].min(), p[:, 1].max()]
x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
d = []
for i in keep:
    c = cv2.approxPolyDP(cs[i], 0.9, True)[:, 0, :]
    pts = [f"{(x - x0):.1f} {(y - y0):.1f}" for x, y in c]
    d.append("M" + "L".join(pts) + "Z")
json.dump({"w": int(x1 - x0), "h": int(y1 - y0), "d": "".join(d)}, open(os.path.join(here, "logo-path.json"), "w"))
print(x1 - x0, y1 - y0, len("".join(d)))
