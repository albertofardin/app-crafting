"""Scontorna illustrazioni su sfondo CHIARO (bianco, anche con macchie
d'acquerello pallide). Per gli sfondi scuri usa scontorna_scuro.py.

1. Trasparenza da quanto il pixel è più scuro del bianco (canale più chiaro:
   le macchie pallide colorate contano poco e spariscono).
2. L'oggetto principale (sotto la riga TAGLIO) diventa pieno dentro la sua
   sagoma convessa, così il vetro chiaro non diventa trasparente.
3. Il resto (fumo, vapore) resta semitrasparente con il suo colore chiaro:
   sullo sfondo scuro dell'app si legge come fumo.
4. Ritaglio quadrato attorno al soggetto, 512x512 RGBA.

uso: python scontorna_chiaro.py in.jpg out.png soglia taglio
  soglia: quanto scuro deve essere un pixel per far parte dell'oggetto pieno (0.3)
  taglio: riga (in pixel dell'originale) sopra cui nulla è pieno, es. l'imboccatura
"""
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull

src, dst, SOGLIA, TAGLIO = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4])
I = np.asarray(Image.open(src).convert("RGB"), dtype=np.float64) / 255
H, W, _ = I.shape

d = ndi.gaussian_filter(1 - I.max(-1), 1.0)
a = np.clip((d - 0.14) / 0.55, 0, 1)

grezzo = ndi.binary_opening(ndi.binary_fill_holes(ndi.binary_closing(d > SOGLIA, iterations=4)), iterations=3)
grezzo[:TAGLIO] = False
lab, n = ndi.label(grezzo)
corpo = np.zeros((H, W), bool)
for k in range(1, n + 1):
    m = lab == k
    ys, xs = np.nonzero(m)
    if m.sum() < H * W * 0.002:  # frammenti: restano semitrasparenti
        continue
    pts = np.c_[xs, ys]
    tela = Image.new("L", (W, H))
    ImageDraw.Draw(tela).polygon([tuple(p) for p in pts[ConvexHull(pts).vertices]], fill=1)
    sagoma = np.asarray(tela, bool)
    # dentro la sagoma è pieno solo ciò che non è sfondo (non le "spalle" accanto al collo)
    corpo |= sagoma & ndi.binary_fill_holes(ndi.binary_closing(d > 0.12, iterations=4) & sagoma)
corpo = ndi.gaussian_filter(ndi.binary_erosion(corpo, iterations=1).astype(float), 1.2)
alpha = np.maximum(a, corpo)

ys, xs = np.nonzero(alpha > 0.12)
cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
lato = max(ys.max() - ys.min(), xs.max() - xs.min()) * 1.08
img = Image.fromarray((np.dstack([I, alpha]) * 255).round().astype(np.uint8), "RGBA")
box = tuple(int(round(v)) for v in (cx - lato / 2, cy - lato / 2, cx + lato / 2, cy + lato / 2))
img.crop(box).resize((512, 512), Image.LANCZOS).save(dst, optimize=True)
print(dst, "ritaglio", box)
