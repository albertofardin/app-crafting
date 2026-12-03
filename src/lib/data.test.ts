// `bun test` (o `bun run check-data`): controlla la coerenza dei JSON dopo
// averli modificati a mano, e la logica di risoluzione delle ricette.
import { expect, test } from "bun:test";
import config from "../../public/data/config.json";
import giocatori from "../../public/data/giocatori.json";
import risorse from "../../public/data/risorse.json";
import azioni from "../../public/data/ricette.json";
import { existsSync } from "fs";
import { normalizzaTag, risolvi, tempoPreparazione, type Dati } from "./data";

const d = { config, giocatori, risorse, azioni } as unknown as Dati;
const img = (p: string) => existsSync(`${import.meta.dir}/../../public/${p}`);

test("dati coerenti", () => {
  const ids = new Set(d.risorse.map(r => r.id));
  const tags = [
    ...d.giocatori.map(g => g.nfc),
    ...d.risorse.flatMap(r => r.nfc),
  ].map(normalizzaTag);
  expect(new Set(tags).size, "UID NFC duplicati").toBe(tags.length);
  for (const r of d.risorse) expect(img(r.immagine), r.immagine).toBe(true);
  for (const g of d.giocatori) {
    expect(Object.keys(d.config.probabilitaMiscelatore), `${g.id}: miscelatore`).toContain(String(g.miscelatore));
    expect(Object.keys(d.config.tempiManiVeloci), `${g.id}: maniVeloci`).toContain(String(g.maniVeloci));
    expect(Array.isArray(g.azioni), `${g.id}: azioni deve essere una lista`).toBe(true);
    for (const a of g.azioni) expect(Object.keys(d.azioni), `${g.id}: ${a}`).toContain(a);
  }
  for (const [nome, az] of Object.entries(d.azioni)) {
    expect(img(az.immagine), az.immagine).toBe(true);
    const coppie = az.ricette.map(r => {
      for (const id of r.risorse) expect(ids.has(id), `${nome}/${r.nome}: ${id}`).toBe(true);
      if (r.immagine) expect(img(r.immagine), r.immagine).toBe(true);
      return [...r.risorse].sort().join("+");
    });
    expect(new Set(coppie).size, `${nome}: coppie duplicate`).toBe(coppie.length);
  }
});

test("risoluzione", () => {
  const g = { ...d.giocatori[0], miscelatore: 1 };
  const [a, b] = d.azioni.pozioni.ricette[0].risorse;
  expect(risolvi(d, g, "pozioni", b, a, 0.69).tipo).toBe("successo"); // ordine indifferente
  expect(risolvi(d, g, "pozioni", a, b, 0.7).tipo).toBe("fallito"); // 70%
  expect(risolvi(d, { ...g, miscelatore: 3 }, "pozioni", a, b, 0.999).tipo).toBe("successo");
  expect(risolvi(d, g, "pozioni", "fiore-abisso", "zanna-lupo", 0).tipo).toBe("maleodorante");
  // Mani veloci: 15 / 10 / 5 minuti, livello sconosciuto → livello 1
  expect([1, 2, 3, 9].map(maniVeloci => tempoPreparazione(d, { ...g, maniVeloci }))).toEqual([900, 600, 300, 900]);
});
