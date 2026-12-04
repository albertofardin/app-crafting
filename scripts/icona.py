"""Genera le icone dell'app (public/images/app) da un PNG trasparente.

uso: python scripts/icona.py public/images/risultati/pozione.png
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 1024  # disegno a 2x e poi riduco: bordi morbidi
src = Image.open(sys.argv[1]).convert("RGBA")
yy, xx = np.mgrid[0:S, 0:S]
r = np.hypot(xx - S / 2, yy - S / 2) / (S / 2)

# fondo: notte viola-nera con bagliore rosso al centro
bg = np.array([11, 9, 17], float)
glow = np.array([150, 25, 45], float)
t = np.clip(1 - r / 0.8, 0, 1) ** 1.6
rgb = bg + (glow - bg) * t[..., None] * 0.85
disco = np.clip((0.94 - r) * S / 2, 0, 1)  # cerchio con bordo antialias
img = Image.fromarray(np.dstack([rgb, disco * 255]).astype(np.uint8), "RGBA")

# anelli oro
d = ImageDraw.Draw(img)
oro = (230, 184, 92, 255)
for m, w in ((0.06, 22), (0.115, 4)):
    d.ellipse([S * m / 2, S * m / 2, S - S * m / 2, S - S * m / 2], outline=oro if w > 5 else (230, 184, 92, 140), width=w)

# pozione con ombra/alone
ill = src.resize((int(S * 0.78),) * 2, Image.LANCZOS)
off = ((S - ill.width) // 2, (S - ill.height) // 2 + 6)
alone = Image.new("RGBA", (S, S))
alone.paste((255, 60, 90, 255), off, ill.split()[3])
alone = alone.filter(ImageFilter.GaussianBlur(28))
alone.putalpha(alone.split()[3].point(lambda v: v * 0.45))
img.alpha_composite(alone)
lay = Image.new("RGBA", (S, S))
lay.paste(ill, off, ill)
# tieni la pozione dentro il disco interno
maschera = Image.new("L", (S, S))
ImageDraw.Draw(maschera).ellipse([S * 0.07, S * 0.07, S * 0.93, S * 0.93], fill=255)
lay.putalpha(Image.fromarray(np.minimum(np.asarray(lay.split()[3]), np.asarray(maschera))))
img.alpha_composite(lay)

for n in (512, 192):
    img.resize((n, n), Image.LANCZOS).save(f"public/images/app/icona-{n}.png", optimize=True)
print("ok")
