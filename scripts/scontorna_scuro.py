"""Scontorna illustrazioni su sfondo scuro e sfumato.

1. Stima lo sfondo con una superficie polinomiale liscia (per canale), rifinita
   in più passaggi sui pixel che "sembrano sfondo".
2. Color-to-alpha rispetto a quello sfondo: alpha minima tale che
   pixel = a*colore + (1-a)*sfondo  -> bagliori e fumo restano semitrasparenti.
3. Il corpo dell'oggetto (alpha alta, buchi riempiti) diventa pieno.
4. Ritaglio quadrato attorno al soggetto, 512x512 RGBA.

uso: python scontorna_scuro.py in.jpg out.png soglia buchi [x0,y0,x1,y1 da cancellare ...]
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

src, dst, SOGLIA, BUCHI, *cancella = sys.argv[1:]
BUCHI = float(BUCHI)  # buchi più piccoli di questa frazione dell'immagine vengono riempiti
SOGLIA = float(SOGLIA)  # differenza dallo sfondo oltre cui un pixel è corpo pieno
I = np.asarray(Image.open(src).convert("RGB"), dtype=np.float64) / 255
H, W, _ = I.shape
yy, xx = np.mgrid[0:H, 0:W]
X, Y = xx / W * 2 - 1, yy / H * 2 - 1


def base(deg):
    return np.stack([X**i * Y**j for i in range(deg + 1) for j in range(deg + 1 - i)], -1)


# zone da ignorare (es. scritte): escluse dal fit e poi riempite di sfondo
escludi = np.zeros((H, W), bool)
for r in cancella:
    x0, y0, x1, y1 = map(int, r.split(","))
    escludi[y0:y1, x0:x1] = True

bordo = np.zeros((H, W), bool)
b = int(min(H, W) * 0.06)
bordo[:b], bordo[-b:], bordo[:, :b], bordo[:, -b:] = True, True, True, True
campione = bordo & ~escludi

A = base(4)
for _ in range(4):
    coef = np.linalg.lstsq(A[campione], I[campione], rcond=None)[0]
    B = np.clip(A @ coef, 1e-3, 1 - 1e-3)
    d = np.abs(ndi.gaussian_filter(I, (1.5, 1.5, 0)) - B).max(-1)
    campione = (d < 0.035) & ~escludi

I[escludi] = B[escludi]

# color-to-alpha solo verso il chiaro: ciò che è più scuro dello sfondo è
# sfondo (vignettatura, rumore JPEG), salvo stare dentro il corpo pieno
up = (np.maximum(I - B, 0) / (1 - B)).max(-1)
a = ndi.gaussian_filter(up, 1.0)
a = np.clip((a - 0.05) / 0.95, 0, 1)

# corpo pieno: differenza netta dallo sfondo, chiusura, solo i buchi piccoli
# riempiti (non gli spazi aperti tra catena e bottiglia), via i frammenti
diff = np.abs(ndi.gaussian_filter(I, (2, 2, 0)) - B).max(-1)
corpo = ndi.binary_closing((a > 0.4) | (diff > SOGLIA), iterations=2)
buchi, n = ndi.label(ndi.binary_fill_holes(corpo) & ~corpo)
aree = ndi.sum(buchi > 0, buchi, range(1, n + 1))
# un buco si riempie se è piccolo o se il suo colore non è quello dello sfondo
# (interno scuro di una bottiglia sì, spazio vuoto dentro un manico no)
diff_media = ndi.mean(diff, buchi, range(1, n + 1))
corpo |= np.isin(buchi, 1 + np.flatnonzero((aree < H * W * BUCHI) | (diff_media > 0.05)))
corpo = ndi.binary_opening(corpo, iterations=2)
lab, n = ndi.label(corpo)
aree = ndi.sum(corpo, lab, range(1, n + 1))
corpo = np.isin(lab, 1 + np.flatnonzero(aree > H * W * 0.0006))
corpo = ndi.gaussian_filter(ndi.binary_erosion(corpo, iterations=1).astype(float), 1.2)
alpha = np.maximum(a, corpo)

# colore "sottratto" dallo sfondo dove è semitrasparente
F = np.where(alpha[..., None] > 1e-3, B + (I - B) / np.maximum(alpha, 1e-3)[..., None], 0)
F = np.clip(F, 0, 1)
F = corpo[..., None] * I + (1 - corpo[..., None]) * F

# ritaglio quadrato attorno al soggetto
ys, xs = np.nonzero(alpha > 0.12)
cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
lato = max(ys.max() - ys.min(), xs.max() - xs.min()) * 1.08
rgba = np.dstack([F, alpha])
img = Image.fromarray((rgba * 255).round().astype(np.uint8), "RGBA")
box = tuple(int(round(v)) for v in (cx - lato / 2, cy - lato / 2, cx + lato / 2, cy + lato / 2))
img = img.crop(box).resize((512, 512), Image.LANCZOS)
img.save(dst, optimize=True)
print(dst, "ritaglio", box)
