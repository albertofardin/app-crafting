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
import { existsSync, readFileSync } from "fs";
import { rollAccident, type Counter } from "./accidents";
import { toJson } from "./edits";
import {
  brewingSeconds,
  extract,
  extractable,
  findRecipe,
  fromPlayer,
  normalizeTag,
  resolve,
  toPlayer,
  tripletKey,
  type Data,
  type Rarity,
} from "./data";

const d = { config, players: players.map(toPlayer), resources, tools, principles, talents, accidents } as unknown as Data;
const img = (p: string) => existsSync(`${import.meta.dir}/../../public/${p}`);
const LEGENDARY = "leggendaria"; // rarità che può dare principi di altri tipi
const LEVELS = ["1", "2", "3"];

test("dati coerenti", () => {
  const ids = new Set(d.resources.map(r => r.id));
  const toolIds = d.tools.map(t => t.id);
  const pIds = new Set(d.principles.map(p => p.id));
  const pType = new Map(d.principles.map(p => [p.id, p.type]));
  const unique = new Set(d.principles.filter(p => p.unique).map(p => p.id));
  expect(pIds.size, "principi con id duplicato").toBe(d.principles.length);
  expect(ids.size, "risorse con id duplicato").toBe(d.resources.length);
  expect(new Set(toolIds).size, "strumenti con id duplicato").toBe(toolIds.length);
  for (const p of d.principles)
    expect(d.resources.map(r => r.type), `principio ${p.id}: type "${p.type}" non è un tipo di risorsa`).toContain(p.type);

  // le parole d'accesso del registro valgono anche come badge master: niente doppioni con i cartellini
  const keys = d.config.adminPasswords;
  expect(Array.isArray(keys) && keys.length > 0, "config.adminPasswords: almeno una parola d'accesso").toBe(true);
  for (const k of keys)
    expect(normalizeTag(k).length, `config.adminPasswords "${k}": almeno 3 lettere o cifre`).toBeGreaterThanOrEqual(3);
  const tags = [...d.players.map(p => p.nfc), ...d.resources.flatMap(r => r.nfc), ...d.tools.flatMap(t => t.nfc), ...keys].map(
    normalizeTag
  );
  expect(new Set(tags).size, "UID NFC duplicati (cartellini e adminPasswords)").toBe(tags.length);

  // config
  const c = d.config;
  for (const lv of LEVELS) {
    const y = c.yield[lv];
    expect(y?.length === 2 && y[0] >= 1 && y[1] >= y[0], `config.yield["${lv}"]: [minimo da 1, massimo >= minimo]`).toBe(true);
    expect(c.failChance[lv] >= 0 && c.failChance[lv] <= 100, `config.failChance["${lv}"]: tra 0 e 100`).toBe(true);
    const a = c.analysis.levels[lv];
    expect(a?.seconds > 0, `config.analysis.levels["${lv}"].seconds`).toBe(true);
    for (const r of a.rarities) expect(Object.keys(c.principlesPerRarity), `analysis livello ${lv}: rarità "${r}"`).toContain(r);
  }
  for (const f of Object.values(c.speedFactor)) expect(f > 0 && f <= 1, `speedFactor ${f}: tra 0 e 1`).toBe(true);
  expect(c.extraMixFactor >= 0, "extraMixFactor: da 0 in su").toBe(true);
  expect(Number.isInteger(c.maxComponents) && c.maxComponents >= 1, "maxComponents: intero da 1 in su").toBe(true);
  expect(img(c.analysis.image), c.analysis.image).toBe(true);

  for (const t of d.tools) expect(img(t.image), t.image).toBe(true);
  for (const r of d.resources) {
    expect(img(r.image), r.image).toBe(true);
    expect(Object.keys(r.principles).sort(), `${r.id}: un elenco di principi per ogni strumento`).toEqual([...toolIds].sort());
    const n = d.config.principlesPerRarity[r.rarity as Rarity];
    for (const [tool, ps] of Object.entries(r.principles)) {
      // lista vuota = lo strumento non ne ricava nulla
      expect([0, n], `${r.id} con ${tool}: ${ps.length} principi, ne servono ${n} (rarità ${r.rarity})`).toContain(ps.length);
      expect(new Set(ps).size, `${r.id} con ${tool}: principi ripetuti (la quantità la decide la precisione)`).toBe(ps.length);
      for (const p of ps) expect(pIds.has(p), `${r.id} con ${tool}: principio sconosciuto "${p}"`).toBe(true);
      // ogni principio viene da un solo tipo di risorsa; i principi unici solo dalle leggendarie
      if (r.rarity !== LEGENDARY)
        for (const p of ps) {
          expect(pType.get(p), `${r.id} (${r.type}) con ${tool}: "${p}" si ricava solo da risorse di tipo ${pType.get(p)}`).toBe(r.type);
          expect(unique.has(p), `${r.id} con ${tool}: "${p}" è un principio unico, solo per le leggendarie`).toBe(false);
        }
      // leggendaria: esattamente un principio speciale (dell'altro tipo, o l'unico del proprio tipo)
      else if (ps.length) {
        for (const p of ps)
          if (unique.has(p)) expect(pType.get(p), `${r.id} (${r.type}) con ${tool}: "${p}" è il principio unico di un altro tipo`).toBe(r.type);
        const special = ps.filter(p => unique.has(p) || pType.get(p) !== r.type);
        expect(special.length, `${r.id} con ${tool}: serve esattamente un principio speciale, ce ne sono ${special.length}`).toBe(1);
      }
    }
  }
  // ogni principio si ricava con almeno 2 strumenti: chi non ne sa usare uno non resta tagliato fuori
  // (tranne i principi unici, apposta rari: almeno 1)
  for (const p of d.principles) {
    if (unique.has(p.id)) {
      const via = toolIds.filter(t => d.resources.some(r => (r.principles[t] ?? []).includes(p.id)));
      expect(via.length, `principio unico ${p.id}: nessuna leggendaria lo dà`).toBeGreaterThanOrEqual(1);
      continue;
    }
    const via = toolIds.filter(t => d.resources.some(r => (r.principles[t] ?? []).includes(p.id)));
    expect(via.length, `principio ${p.id}: si ricava solo con ${via.join(", ") || "nessuno strumento"}`).toBeGreaterThanOrEqual(2);
  }

  // chiavi di players.json scritte giuste (un refuso, es. "velocita", darebbe un valore mancante)
  const KEYS = ["id", "nome", "nfc", "precisione", "velocità", "analisi", "talenti", "strumenti", "incidenti"];
  for (const p of players) expect(Object.keys(p).sort(), `players.json, ${p.id}: chiavi`).toEqual([...KEYS].sort());

  for (const p of d.players) {
    expect(LEVELS, `${p.id}: precisione deve essere 1, 2 o 3`).toContain(String(p.precision));
    expect(LEVELS, `${p.id}: velocità deve essere 1, 2 o 3`).toContain(String(p.speed));
    expect(LEVELS, `${p.id}: analisi deve essere 1, 2 o 3`).toContain(String(p.analysis));
    expect(Array.isArray(p.talents), `${p.id}: talenti deve essere una lista`).toBe(true);
    expect(Array.isArray(p.tools) && p.tools.length > 0, `${p.id}: strumenti, almeno uno strumento`).toBe(true);
    expect(typeof p.accidents, `${p.id}: incidenti obbligatorio, true o false`).toBe("boolean");
    for (const a of p.talents) expect(Object.keys(d.talents), `${p.id}: talento ${a}`).toContain(a);
    for (const t of p.tools) expect(toolIds, `${p.id}: strumento ${t}`).toContain(t);
  }

  for (const [name, t] of Object.entries(d.talents)) {
    expect(img(t.image), t.image).toBe(true);
    expect(t.minutes > 0, `${name}: minutes`).toBe(true);
    const keys = t.recipes.map(r => {
      expect(r.principles.length, `${name}/${r.name}: servono 3 principi`).toBe(3);
      for (const p of r.principles) expect(pIds.has(p), `${name}/${r.name}: principio sconosciuto "${p}"`).toBe(true);
      if (r.image) expect(img(r.image), r.image).toBe(true);
      return tripletKey(r.principles);
    });
    expect(new Set(keys).size, `${name}: terzetti di principi duplicati`).toBe(keys.length);
  }
});

// Ogni ricetta deve essere ottenibile: tutti i suoi principi si ricavano da
// qualche lavorazione. Per informazione: quanto spesso un terzetto formato a
// caso (principi pescati in proporzione a quanto sono comuni) è una ricetta,
// e quante ricette raggiunge ogni personaggio con gli strumenti che sa usare.
test("ricette raggiungibili", () => {
  const all = d.resources.flatMap(r => d.tools.flatMap(t => extractable(r, t.id)));
  const freq = new Map<string, number>();
  for (const p of all) freq.set(p, (freq.get(p) ?? 0) + 1);
  const w = [...freq].map(([p, n]) => [p, n / all.length] as const);
  for (const [name, t] of Object.entries(d.talents)) {
    const never = t.recipes.filter(r => r.principles.some(p => !freq.has(p))).map(r => r.name);
    expect(never, `${name}: ricette con principi che nessuna lavorazione dà`).toEqual([]);
    let hit = 0;
    for (const [a, pa] of w) for (const [b, pb] of w) for (const [c, pc] of w) if (findRecipe(t, [a, b, c])) hit += pa * pb * pc;
    const reach = d.players.map(p => {
      const got = new Set(d.resources.flatMap(r => p.tools.flatMap(tl => extractable(r, tl))));
      return `${p.id} ${t.recipes.filter(r => r.principles.every(x => got.has(x))).length}/${t.recipes.length}`;
    });
    console.log(`${name}: ${Math.round(100 - hit * 100)}% di terzetti maleodoranti a caso; raggiungibili: ${reach.join(", ")}`);
  }
});

test("lavorazione, durata e risoluzione", () => {
  const p = { ...d.players[0], precision: 1, speed: 1 };
  const r = d.resources.find(x => d.tools.some(t => extractable(x, t.id).length > 1))!;
  const tool = d.tools.find(t => extractable(r, t.id).length > 1)!.id;
  const n = extractable(r, tool).length;
  // quantità: ogni principio tra il minimo e il massimo della precisione
  for (const lv of LEVELS) {
    const [min, max] = d.config.yield[lv];
    for (const rnd of [() => 0, () => 0.999]) {
      const got = extract(d, { ...p, precision: Number(lv) }, r, tool, rnd);
      expect(got.length).toBe(n * (rnd() < 0.5 ? min : max));
    }
  }

  // durata: minuti × velocità, + extraMixFactor per ogni terzetto oltre il primo
  const talent = Object.keys(d.talents)[0];
  const t = d.talents[talent];
  const s = t.minutes * 60;
  const f = d.config.speedFactor;
  expect([1, 2, 3, 9].map(speed => brewingSeconds(d, { ...p, speed }, talent))).toEqual(
    [f[1], f[2], f[3], f[1]].map(v => Math.round(s * v))
  );
  expect(brewingSeconds(d, p, talent, 3)).toBe(Math.round(s * f[1] * (1 + 2 * d.config.extraMixFactor)));

  // risoluzione: ogni terzetto è una ricetta (in qualunque ordine) o un maleodorante
  const ok = () => 0.999; // tiro di precisione sempre riuscito (a meno di failChance 100)
  const recipe = [...t.recipes[0].principles].reverse();
  const ids = d.principles.map(x => x.id);
  const none = ids.flatMap(a => ids.flatMap(b => ids.map(c => [a, b, c]))).find(x => !findRecipe(t, x))!;
  const r1 = resolve(d, p, talent, [recipe], ok);
  expect(r1.type).toBe("success");
  expect(r1.items).toEqual([expect.objectContaining({ type: "success", qty: 1 })]);
  expect(resolve(d, p, talent, [recipe, recipe], ok).items[0].qty).toBe(2);
  const mix = resolve(d, p, talent, [none, recipe], ok);
  expect(mix.type).toBe("success");
  expect(mix.items.map(i => i.type)).toEqual(["success", "stinky"]);
  expect(resolve(d, p, talent, [none], ok).type).toBe("stinky");
  // precisione: un terzetto giusto può andare in cenere, gli altri no
  if (d.config.failChance[1] > 0) {
    let k = 0;
    const seq = () => (k++ === 0 ? 0 : 0.999); // il primo tiro fallisce
    const res = resolve(d, p, talent, [recipe, recipe], seq);
    expect(res.type).toBe("success");
    expect(res.items.map(i => [i.type, i.qty])).toEqual([["success", 1], ["failure", 1]]);
    expect(resolve(d, p, talent, [recipe], () => 0).type).toBe("failure");
  }
  // il maleodorante non tira la precisione
  expect(resolve(d, p, talent, [none], () => 0).type).toBe("stinky");
  expect(resolve(d, { ...p, precision: 3 }, talent, [recipe], () => 0).type).toBe(
    d.config.failChance[3] > 0 ? "failure" : "success"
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

// pagina admin: i JSON esportati devono avere lo stesso formato dei file del repo
// (nel diff solo le modifiche vere) e i personaggi tornare con le chiavi italiane
test("esportazione dei JSON dalla pagina admin", () => {
  for (const f of ["players", "resources", "tools"]) {
    const text = readFileSync(`${import.meta.dir}/../../public/data/${f}.json`, "utf8");
    expect(toJson(JSON.parse(text)), `${f}.json: formato diverso da quello esportato`).toBe(text);
  }
  expect(d.players.map(fromPlayer)).toEqual(players);
});
