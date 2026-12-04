"""Genera le icone dell'app (public/images/app) da un PNG trasparente.

Quadrato con angoli poco arrotondati, fondo notte con bagliore viola al centro,
sottile filo oro sul bordo e il logo grande, quasi fino al bordo.

uso: python scripts/icona.py public/images/app/logo.png
"""
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 1024  # disegno a 2x e poi riduco: bordi morbidi
RAGGIO = 0.12  # raggio degli angoli, in frazione del lato
LOGO = 1.0  # lato del logo rispetto all'icona (il PNG ha già un piccolo margine)
src = Image.open(sys.argv[1]).convert("RGBA")

# fondo: notte viola-nera con bagliore viola al centro
yy, xx = np.mgrid[0:S, 0:S]
r = np.hypot(xx - S / 2, yy - S / 2) / (S / 2)
bg = np.array([11, 9, 17], float)
glow = np.array([110, 40, 160], float)
t = np.clip(1 - r / 0.9, 0, 1) ** 1.6
rgb = bg + (glow - bg) * t[..., None] * 0.85
img = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")

# logo con alone viola
ill = src.resize((int(S * LOGO),) * 2, Image.LANCZOS)
off = ((S - ill.width) // 2, (S - ill.height) // 2)
alone = Image.new("RGBA", (S, S))
alone.paste((190, 110, 255, 255), off, ill.split()[3])
alone = alone.filter(ImageFilter.GaussianBlur(28))
alone.putalpha(alone.split()[3].point(lambda v: v * 0.45))
img.alpha_composite(alone)
img.alpha_composite(ill, off)

# filo oro sul bordo, poi angoli arrotondati
d = ImageDraw.Draw(img)
rr = int(S * RAGGIO)
d.rounded_rectangle([6, 6, S - 7, S - 7], radius=rr - 6, outline=(230, 184, 92, 200), width=6)
maschera = Image.new("L", (S, S))
ImageDraw.Draw(maschera).rounded_rectangle([0, 0, S - 1, S - 1], radius=rr, fill=255)
img.putalpha(maschera)

for n in (512, 192):
    img.resize((n, n), Image.LANCZOS).save(f"public/images/app/icona-{n}.png", optimize=True)
print("ok")
