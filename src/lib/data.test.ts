// `bun test` (o `bun run check-data`): controlla la coerenza dei JSON dopo
// averli modificati a mano, e la logica di risoluzione delle ricette.
import { expect, test } from "bun:test";
import config from "../../public/data/config.json";
import players from "../../public/data/players.json";
import resources from "../../public/data/resources.json";
import talents from "../../public/data/talents.json";
import { existsSync } from "fs";
import { brewingSeconds, normalizeTag, resolve, type Data } from "./data";

const d = { config, players, resources, talents } as unknown as Data;
const img = (p: string) => existsSync(`${import.meta.dir}/../../public/${p}`);

test("dati coerenti", () => {
  const ids = new Set(d.resources.map(r => r.id));
  const tags = [...d.players.map(p => p.nfc), ...d.resources.flatMap(r => r.nfc)].map(normalizeTag);
  expect(new Set(tags).size, "UID NFC duplicati").toBe(tags.length);
  for (const r of d.resources) expect(img(r.image), r.image).toBe(true);
  for (const p of d.players) {
    expect(Object.keys(d.config.successChance), `${p.id}: precision`).toContain(String(p.precision));
    expect(Object.keys(d.config.speedFactor), `${p.id}: speed`).toContain(String(p.speed));
    expect(Array.isArray(p.talents), `${p.id}: talents deve essere una lista`).toBe(true);
    for (const a of p.talents) expect(Object.keys(d.talents), `${p.id}: ${a}`).toContain(a);
  }
  for (const f of Object.values(d.config.speedFactor)) expect(f > 0 && f <= 1, `speedFactor ${f}: tra 0 e 1`).toBe(true);
  for (const [name, talent] of Object.entries(d.talents)) {
    expect(img(talent.image), talent.image).toBe(true);
    expect(talent.minutes > 0, `${name}: minutes`).toBe(true);
    const pairs = talent.recipes.map(r => {
      for (const id of r.resources) expect(ids.has(id), `${name}/${r.name}: ${id}`).toBe(true);
      if (r.image) expect(img(r.image), r.image).toBe(true);
      return [...r.resources].sort().join("+");
    });
    expect(new Set(pairs).size, `${name}: coppie duplicate`).toBe(pairs.length);
  }
});

test("risoluzione", () => {
  const p = { ...d.players[0], precision: 1, speed: 1 };
  const talent = Object.keys(d.talents)[0];
  const [a, b] = d.talents[talent].recipes[0].resources;
  // i valori vengono da config.json: il test controlla la logica, non i numeri
  const chance = (lv: number) => d.config.successChance[lv] / 100;
  expect(resolve(d, p, talent, b, a, chance(1) - 0.01).type).toBe("success"); // ordine indifferente
  if (chance(1) < 1) expect(resolve(d, p, talent, a, b, chance(1)).type).toBe("failure");
  expect(resolve(d, { ...p, precision: 3 }, talent, a, b, chance(3) - 0.001).type).toBe("success");
  expect(resolve(d, p, talent, "fiore-abisso", "zanna-lupo", 0).type).toBe("stinky");
  // Velocità: minuti dell'arte × moltiplicatore del livello; livello sconosciuto → livello 1
  const s = d.talents[talent].minutes * 60;
  const f = d.config.speedFactor;
  expect([1, 2, 3, 9].map(speed => brewingSeconds(d, { ...p, speed }, talent))).toEqual(
    [f[1], f[2], f[3], f[1]].map(x => Math.round(s * x))
  );
});
