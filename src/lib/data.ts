// Tipi e logica dei dati in public/data/*.json (modificabili a mano).
import { applyEdits } from "./edits";

export type Rarity = "comune" | "non comune" | "rara" | "leggendaria";

export interface Resource {
  id: string;
  nfc: string[]; // più copie fisiche dello stesso cartellino → più UID
  name: string;
  type: "vegetale" | "animale";
  rarity: Rarity;
  description: string;
  image: string;
  // principi diversi che ogni strumento ne ricava (quanti di ciascuno dipende dalla precisione);
  // lista vuota = lo strumento non ne ricava nulla
  principles: Record<string, string[]>;
}

export interface Tool {
  id: string;
  nfc: string[];
  name: string;
  verb: string; // "triturare"
  working: string; // "Triturando", mostrato durante la lavorazione
  color: string;
  image: string;
}

export interface Principle {
  id: string;
  name: string;
  color: string;
  type: string; // tipo di risorsa da cui si ricava ("vegetale", "animale"); le leggendarie fanno eccezione
  unique?: boolean; // principio unico del suo tipo: si ricava solo da una leggendaria di quel tipo
}

export interface Player {
  id: string;
  name: string;
  nfc: string;
  precision: number; // 1, 2 o 3: quantità estratta di ogni principio (config.yield)
  speed: number; // 1, 2 o 3: riduce il tempo di preparazione
  analysis: number; // 1, 2 o 3: livello di analisi delle risorse (config.analysis.levels)
  talents: string[]; // id dei talenti appresi (potions, ointments, elixirs…)
  tools: string[]; // id degli strumenti che sa usare
  accidents: boolean; // true = può subire incidenti di laboratorio, false = esonerato
}

export interface Outcome {
  name: string;
  description: string;
  image: string;
}

// ricetta su un terzetto di principi (l'ordine non conta, i doppioni sì: Terra + Terra + Sale)
export interface Recipe {
  principles: [string, string, string];
  name: string;
  description: string;
  image?: string; // se assente usa l'immagine del talento
}

export interface Talent {
  name: string;
  description: string;
  image: string;
  color?: string; // colore d'accento dell'app quando si pratica questo talento (es. "#ff4d6d")
  minutes: number; // tempo di preparazione di un terzetto a velocità 1
  recipes: Recipe[];
}

// livello di analisi: quanto dura l'esame e quali rarità si riescono a esaminare
export interface AnalysisLevel {
  seconds: number;
  rarities: Rarity[];
}

export interface Config {
  yield: Record<string, [number, number]>; // per livello di precisione: quantità minima e massima di ogni principio
  failChance: Record<string, number>; // per livello di precisione: % che un terzetto giusto vada in cenere
  speedFactor: Record<string, number>; // moltiplicatore del tempo per livello di velocità
  extraMixFactor: number; // ogni terzetto oltre il primo aggiunge questa frazione del tempo (0.5 = +50%)
  maxComponents: number;
  principlesPerRarity: Record<Rarity, number>; // quanti principi diversi dà una risorsa con uno strumento
  analysis: {
    name: string;
    description: string;
    image: string;
    color: string;
    levels: Record<string, AnalysisLevel>;
  };
  idleSeconds: number;
  stinky: Outcome;
  failure: Outcome;
  adminPasswords: string[]; // parole d'accesso del registro e UID dei badge master
}

// incidente di laboratorio (accidents.json): racconto + chiamata da subire
export interface Accident {
  id: string;
  title: string;
  text: string;
  call: string; // es. "CONFUSIONE! per 10 minuti"
}

export interface Accidents {
  minBrews: number; // l'incidente arriva tra la preparazione numero minBrews...
  maxBrews: number; // ...e la numero maxBrews (estratta a caso, per personaggio)
  list: Accident[];
}

export interface Data {
  config: Config;
  players: Player[];
  resources: Resource[];
  tools: Tool[];
  principles: Principle[];
  talents: Record<string, Talent>;
  accidents: Accidents;
}

export type OutcomeType = "success" | "stinky" | "failure";

// una riga del risultato: "Pozione di Cura ×2"
export interface ResultItem {
  type: OutcomeType;
  outcome: Outcome;
  qty: number;
}

// I lettori scrivono l'UID in formati diversi (04:A2:…, 04a2…): confrontiamo
// solo lettere e cifre, in maiuscolo.
export const normalizeTag = (s: string) => s.replace(/[^0-9a-z]/gi, "").toUpperCase();

const load = async (file: string) => {
  const r = await fetch(`data/${file}.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`Impossibile caricare data/${file}.json`);
  return r.json();
};

// players.json ha le chiavi in italiano (lo compilano i master); nel codice restano in inglese
export const toPlayer = (p: Record<string, any>): Player => ({
  id: p.id,
  name: p.nome,
  nfc: p.nfc,
  precision: p.precisione,
  speed: p["velocità"],
  analysis: p.analisi,
  talents: p.talenti,
  tools: p.strumenti,
  accidents: p.incidenti,
});

// inverso di toPlayer, con le chiavi nell'ordine del file (per l'esportazione dalla pagina admin)
export const fromPlayer = (p: Player) => ({
  id: p.id,
  nome: p.name,
  nfc: p.nfc,
  precisione: p.precision,
  "velocità": p.speed,
  analisi: p.analysis,
  talenti: p.talents,
  strumenti: p.tools,
  incidenti: p.accidents,
});

// players, resources e tools possono avere modifiche fatte dalla pagina admin (vedi edits.ts)
export async function loadData(): Promise<Data> {
  const [config, players, resources, tools, principles, talents, accidents] = await Promise.all(
    ["config", "players", "resources", "tools", "principles", "talents", "accidents"].map(load)
  );
  return {
    config,
    players: applyEdits("players", players).map(toPlayer),
    resources: applyEdits("resources", resources),
    tools: applyEdits("tools", tools),
    principles,
    talents,
    accidents,
  };
}

// confronto come per i cartellini: un badge letto in formato diverso (04:A2… / 04a2…) vale lo stesso
export const isMasterKey = (d: Data, s: string) =>
  !!normalizeTag(s) && d.config.adminPasswords.some(p => normalizeTag(p) === normalizeTag(s));

export const findPlayer = (d: Data, tag: string) => d.players.find(p => normalizeTag(p.nfc) === tag);

const byTag = <T extends { nfc: string[] }>(list: T[], tag: string) =>
  list.find(x => x.nfc.some(n => normalizeTag(n) === tag));
export const findResource = (d: Data, tag: string) => byTag(d.resources, tag);
export const findTool = (d: Data, tag: string) => byTag(d.tools, tag);

// Livello sconosciuto → valore del livello 1.
const level = <T>(table: Record<string, T>, lv: number): T => table[lv] ?? table[1];
export const yieldRange = (d: Data, p: Player) => level(d.config.yield, p.precision);
export const failChance = (d: Data, p: Player) => level(d.config.failChance, p.precision) ?? 0;
export const speedFactor = (d: Data, p: Player) => level(d.config.speedFactor, p.speed) ?? 1;
export const analysisLevel = (d: Data, p: Player): AnalysisLevel => level(d.config.analysis.levels, p.analysis);

// principio dal suo id; uno sconosciuto (JSON modificato a mano) diventa grigio invece di rompere la pagina
export const principleOf = (d: Data, id: string): Principle =>
  d.principles.find(p => p.id === id) ?? { id, name: id, color: "#9d94ab", type: "" };

const RARITY_PLURAL: Record<Rarity, string> = {
  comune: "comuni",
  "non comune": "non comuni",
  rara: "rare",
  leggendaria: "leggendarie",
};
// rarità esaminabili: "solo comuni", "fino alle non comuni", "tutte le risorse"
export const raritiesLabel = (rs: Rarity[]) =>
  rs.length >= Object.keys(RARITY_PLURAL).length
    ? "tutte le risorse"
    : rs.length === 1
      ? `solo ${RARITY_PLURAL[rs[0]]}`
      : `fino alle ${RARITY_PLURAL[rs[rs.length - 1]]}`;

// principi diversi che uno strumento ricava da una risorsa (lista vuota = nulla)
export const extractable = (r: Resource, tool: string) => [...new Set(r.principles[tool] ?? [])];

// Lavorazione: ogni principio esce in una quantità a caso nell'intervallo della
// precisione del giocatore (es. [1, 2]). Restituisce la lista con i doppioni.
export function extract(d: Data, p: Player, r: Resource, tool: string, rnd = Math.random) {
  const [min, max] = yieldRange(d, p);
  return extractable(r, tool).flatMap(x => Array<string>(min + Math.floor(rnd() * (max - min + 1))).fill(x));
}

// Durata di una preparazione in secondi: minuti del talento × velocità, più
// extraMixFactor del tempo per ogni terzetto oltre il primo.
export const brewingSeconds = (d: Data, p: Player, talent: string, triplets = 1) =>
  Math.round(
    d.talents[talent].minutes * 60 * speedFactor(d, p) * (1 + d.config.extraMixFactor * Math.max(triplets - 1, 0))
  );

// bonus della velocità: "tempo normale", "−25% tempo", "−50% tempo"
export const speedLabel = (factor: number) =>
  factor >= 1 ? "tempo normale" : `−${Math.round((1 - factor) * 100)}% tempo`;

// quantità della precisione: "1 per principio", "1-2 per principio"
export const yieldLabel = ([min, max]: [number, number]) =>
  `${min === max ? min : `${min}-${max}`} per principio`;

export const formatMinutes = (seconds: number) =>
  seconds % 60
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`
    : `${seconds / 60} min`;

// i terzetti si confrontano come insiemi con ripetizioni: l'ordine non conta
export const tripletKey = (ps: readonly string[]) => [...ps].sort().join("+");
export const findRecipe = (t: Talent, ps: readonly string[]) => {
  const k = tripletKey(ps);
  return t.recipes.find(r => tripletKey(r.principles) === k);
};

// Esito della preparazione: ogni terzetto è una ricetta del talento o un
// maleodorante. Per ogni ricetta si tira la precisione: se fallisce quel
// terzetto va in cenere (gli altri no). I risultati uguali si sommano (×2).
export function resolve(
  d: Data,
  p: Player,
  talentId: string,
  triplets: string[][],
  rnd = Math.random
): { type: OutcomeType; items: ResultItem[] } {
  const talent = d.talents[talentId];
  const items: ResultItem[] = [];
  const add = (type: OutcomeType, outcome: Outcome) => {
    const same = items.find(i => i.type === type && i.outcome.name === outcome.name);
    if (same) same.qty++;
    else items.push({ type, outcome, qty: 1 });
  };
  for (const t of triplets) {
    const r = findRecipe(talent, t);
    if (!r) add("stinky", d.config.stinky);
    else if (rnd() * 100 < failChance(d, p)) add("failure", d.config.failure);
    else add("success", { name: r.name, description: r.description, image: r.image ?? talent.image });
  }
  if (!items.length) add("stinky", d.config.stinky);
  // prima le ricette riuscite, poi quelle in cenere, poi i maleodoranti
  const ORDER: Record<OutcomeType, number> = { success: 0, failure: 1, stinky: 2 };
  items.sort((i, j) => ORDER[i.type] - ORDER[j.type] || j.qty - i.qty);
  return { type: items[0].type, items };
}

// "Pozione di Cura ×2 + Composto maleodorante" (registro)
export const summary = (items: ResultItem[]) =>
  items.map(i => (i.qty > 1 ? `${i.outcome.name} ×${i.qty}` : i.outcome.name)).join(" + ");
