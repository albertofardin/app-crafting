// `bun test` (o `bun run check-data`): controlla la coerenza dei JSON dopo
// averli modificati a mano, la percentuale di maleodoranti e la logica delle ricette.
import { expect, test } from "bun:test";
import accidents from "../../public/data/accidents.json";
import config from "../../public/data/config.json";
import players from "../../public/data/players.json";
import principles from "../../public/data/principles.json";
import resources from "../../public/data/resources.json";
import talents from "../../public/data/talents.json";
import tools from "../../public/data/tools.json";
import { existsSync } from "fs";
import { rollAccident, type Counter } from "./accidents";
import { brewingSeconds, findRecipe, findSpecial, normalizeTag, pairPrinciples, resolve, type Data } from "./data";

const d = { config, players, resources, tools, principles, talents, accidents } as unknown as Data;
const img = (p: string) => existsSync(`${import.meta.dir}/../../public/${p}`);
const LEGENDARY = "leggendaria"; // rarità che può dare principi di altri tipi
const TOLERANCE = 5; // punti percentuali di scarto ammessi da stinkyTarget

test("dati coerenti", () => {
  const ids = new Set(d.resources.map(r => r.id));
  const toolIds = d.tools.map(t => t.id);
  const pIds = new Set(d.principles.map(p => p.id));
  const pType = new Map(d.principles.map(p => [p.id, p.type]));
  for (const p of d.principles) expect(d.resources.map(r => r.type), `principio ${p.id}: type "${p.type}" non è un tipo di risorsa`).toContain(p.type);
  expect(pIds.size, "principi con id duplicato").toBe(d.principles.length);
  expect(new Set(toolIds).size, "strumenti con id duplicato").toBe(toolIds.length);

  const tags = [...d.players.map(p => p.nfc), ...d.resources.flatMap(r => r.nfc), ...d.tools.flatMap(t => t.nfc)].map(
    normalizeTag
  );
  expect(new Set(tags).size, "UID NFC duplicati").toBe(tags.length);

  for (const t of d.tools) expect(img(t.image), t.image).toBe(true);
  for (const r of d.resources) {
    expect(img(r.image), r.image).toBe(true);
    expect(Object.keys(r.principles).sort(), `${r.id}: un elenco di principi per ogni strumento`).toEqual([...toolIds].sort());
    const n = d.config.principlesPerRarity[r.rarity];
    for (const [tool, ps] of Object.entries(r.principles)) {
      // lista vuota = lo strumento non ne ricava nulla
      expect([0, n], `${r.id} con ${tool}: ${ps.length} principi, ne servono ${n} (rarità ${r.rarity})`).toContain(ps.length);
      for (const p of ps) expect(pIds.has(p), `${r.id} con ${tool}: principio sconosciuto "${p}"`).toBe(true);
      // ogni principio viene da un solo tipo di risorsa; solo le leggendarie possono sconfinare
      if (r.rarity !== LEGENDARY)
        for (const p of ps)
          expect(pType.get(p), `${r.id} (${r.type}) con ${tool}: "${p}" si ricava solo da risorse di tipo ${pType.get(p)}`).toBe(r.type);
    }
  }
  for (const p of d.players) {
    expect(Object.keys(d.config.successChance), `${p.id}: precision`).toContain(String(p.precision));
    expect(Object.keys(d.config.speedFactor), `${p.id}: speed`).toContain(String(p.speed));
    expect(Array.isArray(p.talents), `${p.id}: talents deve essere una lista`).toBe(true);
    expect(typeof p.accidents, `${p.id}: accidents obbligatorio, true o false`).toBe("boolean");
    for (const a of p.talents) expect(Object.keys(d.talents), `${p.id}: ${a}`).toContain(a);
  }
  for (const f of Object.values(d.config.speedFactor)) expect(f > 0 && f <= 1, `speedFactor ${f}: tra 0 e 1`).toBe(true);
  for (const [name, t] of Object.entries(d.talents)) {
    expect(img(t.image), t.image).toBe(true);
    expect(t.minutes > 0, `${name}: minutes`).toBe(true);
    const pairs = t.recipes.map(r => {
      for (const p of r.principles) expect(pIds.has(p), `${name}/${r.name}: principio sconosciuto "${p}"`).toBe(true);
      if (r.image) expect(img(r.image), r.image).toBe(true);
      return [...r.principles].sort().join("+");
    });
    expect(new Set(pairs).size, `${name}: coppie di principi duplicate`).toBe(pairs.length);
    const specials = (t.specials ?? []).map(s => {
      for (const id of s.resources) expect(ids.has(id), `${name}/${s.name}: risorsa sconosciuta "${id}"`).toBe(true);
      if (s.image) expect(img(s.image), s.image).toBe(true);
      return [...s.resources].sort().join("+");
    });
    expect(new Set(specials).size, `${name}: ricette speciali duplicate`).toBe(specials.length);
  }
});

// Tutte le lavorazioni possibili (strumento + risorsa che dà almeno un principio),
// combinate a due a due; il giocatore abbina a mano, quindi conta ogni coppia
// principio del primo × principio del secondo: quante sono maleodoranti?
// (= quanto spesso sbaglia chi abbina a caso)
test("maleodoranti vicini all'obiettivo e ricette raggiungibili", () => {
  const comps = d.resources.flatMap(r =>
    Object.entries(r.principles)
      .filter(([, ps]) => ps.length)
      .map(([, ps]) => ({ r: r.id, ps }))
  );
  for (const [name, t] of Object.entries(d.talents)) {
    let pairs = 0;
    let stinky = 0;
    const used = new Set<string>();
    comps.forEach((a, i) =>
      comps.slice(i).forEach(b => {
        if (findSpecial(t, a.r, b.r)) return;
        for (const [x, y] of a.ps.flatMap(x => b.ps.map(y => [x, y] as const))) {
          pairs++;
          const r = findRecipe(t, x, y);
          if (r) used.add(r.name);
          else stinky++;
        }
      })
    );
    const pct = Math.round((100 * stinky) / pairs);
    console.log(`${name}: ${pct}% di coppie maleodoranti (obiettivo ${d.config.stinkyTarget}%)`);
    expect(Math.abs(pct - d.config.stinkyTarget), `${name}: ${pct}% di maleodoranti, obiettivo ${d.config.stinkyTarget}% ±${TOLERANCE}`).toBeLessThanOrEqual(TOLERANCE);
    const never = t.recipes.filter(r => !used.has(r.name)).map(r => r.name);
    expect(never, `${name}: ricette mai raggiungibili con i principi attuali`).toEqual([]);
  }
});

test("risoluzione", () => {
  const p = { ...d.players[0], precision: 1, speed: 1 };
  const talent = Object.keys(d.talents)[0];
  const t = d.talents[talent];
  const [x, y] = t.recipes[0].principles;
  const comp = (ps: string[], resource = "prova") => ({ tool: "mortar", resource, principles: ps });
  // i valori vengono da config.json: il test controlla la logica, non i numeri
  const chance = (lv: number) => d.config.successChance[lv] / 100;
  const ok = chance(1) - 0.01;

  // una coppia = una ricetta; l'ordine dei componenti non conta
  const r1 = resolve(d, p, talent, comp([y]), comp([x]), ok);
  expect(r1.type).toBe("success");
  expect(r1.items).toEqual([expect.objectContaining({ type: "success", qty: 1 })]);
  // stessa coppia tre volte → ×3
  expect(resolve(d, p, talent, comp([x, x, x]), comp([y, y, y]), ok).items[0].qty).toBe(3);
  // di default accoppiamento in ordine: i principi senza compagno vanno persi
  expect(resolve(d, p, talent, comp([x, x, x]), comp([y]), ok).items[0].qty).toBe(1);
  // coppia senza ricetta → maleodorante, che si somma e va in fondo
  const none = d.principles.map(q => q.id).flatMap(a => d.principles.map(q => [a, q.id])).find(([a, b]) => !findRecipe(t, a, b))!;
  const mix = resolve(d, p, talent, comp([x, none[0]]), comp([y, none[1]]), ok);
  expect(mix.type).toBe("success");
  expect(mix.items.map(i => i.type)).toEqual(["success", "stinky"]);
  expect(resolve(d, p, talent, comp([none[0]]), comp([none[1]]), ok).type).toBe("stinky");
  // abbinamento manuale: contano solo le coppie scelte dal giocatore
  const manual = resolve(d, p, talent, comp([none[0], x]), comp([y, none[1]]), ok, [[x, y]]);
  expect(manual.items).toEqual([expect.objectContaining({ type: "success", qty: 1 })]);
  expect(resolve(d, p, talent, comp([x, x]), comp([y, y]), ok, [[x, y], [x, y]]).items[0].qty).toBe(2);
  // ricetta speciale: vale per quella coppia di risorse e ha la precedenza
  const sp = Object.values(d.talents).find(v => v.specials?.length)!;
  const spId = Object.keys(d.talents).find(k => d.talents[k] === sp)!;
  const [ra, rb] = sp.specials![0].resources;
  const rs = resolve(d, p, spId, comp([x], rb), comp([y], ra), ok);
  expect(rs.items).toEqual([expect.objectContaining({ type: "success", qty: 1 })]);
  expect(rs.items[0].outcome.name).toBe(sp.specials![0].name);
  // precisione: oltre la soglia fallisce tutto, ma solo se c'era almeno una ricetta
  if (chance(1) < 1) expect(resolve(d, p, talent, comp([x]), comp([y]), chance(1)).type).toBe("failure");
  expect(resolve(d, p, talent, comp([none[0]]), comp([none[1]]), 0.999).type, "maleodorante resta tale").toBe("stinky");
  expect(resolve(d, { ...p, precision: 3 }, talent, comp([x]), comp([y]), chance(3) - 0.001).type).toBe("success");

  // Velocità: minuti del talento × moltiplicatore del livello; livello sconosciuto → livello 1
  const s = t.minutes * 60;
  const f = d.config.speedFactor;
  expect([1, 2, 3, 9].map(speed => brewingSeconds(d, { ...p, speed }, talent))).toEqual(
    [f[1], f[2], f[3], f[1]].map(v => Math.round(s * v))
  );
});

test("incidenti", () => {
  const a = d.accidents;
  expect(Number.isInteger(a.minBrews) && a.minBrews >= 1, "minBrews: intero da 1 in su").toBe(true);
  expect(a.maxBrews >= a.minBrews, "maxBrews deve essere >= minBrews").toBe(true);
  expect(a.list.length, "almeno un incidente").toBeGreaterThan(0);
  expect(new Set(a.list.map(x => x.id)).size, "incidenti con id duplicato").toBe(a.list.length);
  for (const x of a.list) for (const k of ["id", "title", "text", "call"] as const) expect(x[k]?.trim(), `${x.id}: ${k}`).toBeTruthy();

  // la soglia cade tra minBrews e maxBrews, l'incidente arriva lì, poi il conto riparte
  let rnd = 0;
  const seq = () => (rnd = (rnd * 7919 + 0.37) % 1);
  let c: Counter | undefined;
  let last: string | undefined;
  let since = 0;
  for (let i = 0; i < 500; i++) {
    const r = rollAccident(a, c, seq);
    since++;
    expect(r.counter.next >= a.minBrews && r.counter.next <= a.maxBrews).toBe(true);
    if (r.accident) {
      expect(since, "incidente fuori dall'intervallo").toBeGreaterThanOrEqual(a.minBrews);
      expect(since).toBeLessThanOrEqual(a.maxBrews);
      if (a.list.length > 1) expect(r.accident.id, "stesso incidente due volte di fila").not.toBe(last);
      last = r.accident.id;
      since = 0;
    }
    c = r.counter;
  }
});
