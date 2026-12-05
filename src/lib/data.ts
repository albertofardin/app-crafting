// Tipi e logica dei dati in public/data/*.json (modificabili a mano).

export type Rarity = "comune" | "non comune" | "rara" | "leggendaria";

export interface Resource {
  id: string;
  nfc: string[]; // più copie fisiche dello stesso cartellino → più UID
  name: string;
  type: "vegetale" | "animale";
  rarity: Rarity;
  description: string;
  image: string;
  // principi estratti da ogni strumento (l'ordine non conta); lista vuota = lo strumento non ne ricava nulla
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
}

export interface Player {
  id: string;
  name: string;
  nfc: string;
  precision: number; // 1, 2 o 3: probabilità di riuscita
  speed: number; // 1, 2 o 3: riduce il tempo di preparazione
  talents: string[]; // id dei talenti appresi (potions, ointments, elixirs…)
  accidents: boolean; // true = può subire incidenti di laboratorio, false = esonerato
}

export interface Outcome {
  name: string;
  description: string;
  image: string;
}

// ricetta su una coppia di principi (l'ordine non conta)
export interface Recipe {
  principles: [string, string];
  name: string;
  description: string;
  image?: string; // se assente usa l'immagine del talento
}

// ricetta speciale su una coppia di risorse (qualunque strumento): ha la precedenza
export interface Special {
  resources: [string, string];
  name: string;
  description: string;
  image?: string;
}

export interface Talent {
  name: string;
  description: string;
  image: string;
  color?: string; // colore d'accento dell'app quando si pratica questo talento (es. "#ff4d6d")
  minutes: number; // tempo di preparazione a velocità 1
  recipes: Recipe[];
  specials?: Special[];
}

export interface Config {
  successChance: Record<string, number>; // % di riuscita per livello di precisione
  speedFactor: Record<string, number>; // moltiplicatore del tempo per livello di velocità
  principlesPerRarity: Record<Rarity, number>;
  stinkyTarget: number; // % di coppie maleodoranti a cui tendere (controllata da check-data)
  idleSeconds: number;
  stinky: Outcome;
  failure: Outcome;
  logPassword: string;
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

// un componente lavorato: strumento + risorsa → principi
export interface Component {
  tool: string;
  resource: string;
  principles: string[];
}

// una riga del risultato: "Pozione di Brace Vitale ×2"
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

export async function loadData(): Promise<Data> {
  const [config, players, resources, tools, principles, talents, accidents] = await Promise.all(
    ["config", "players", "resources", "tools", "principles", "talents", "accidents"].map(load)
  );
  return { config, players, resources, tools, principles, talents, accidents };
}

export const findPlayer = (d: Data, tag: string) => d.players.find(p => normalizeTag(p.nfc) === tag);

const byTag = <T extends { nfc: string[] }>(list: T[], tag: string) =>
  list.find(x => x.nfc.some(n => normalizeTag(n) === tag));
export const findResource = (d: Data, tag: string) => byTag(d.resources, tag);
export const findTool = (d: Data, tag: string) => byTag(d.tools, tag);

export const extract = (r: Resource, tool: string) => r.principles[tool] ?? [];

// Livello sconosciuto → valore del livello 1.
export const successChance = (d: Data, p: Player) => d.config.successChance[p.precision] ?? d.config.successChance[1];
export const speedFactor = (d: Data, p: Player) => d.config.speedFactor[p.speed] ?? d.config.speedFactor[1] ?? 1;

// Durata del talento (minuti) ridotta dalla velocità del giocatore, in secondi.
export const brewingSeconds = (d: Data, p: Player, talent: string) =>
  Math.round(d.talents[talent].minutes * 60 * speedFactor(d, p));

// bonus della velocità, parallelo a "85% riuscita": "tempo normale", "−25% tempo", "−50% tempo"
export const speedLabel = (factor: number) =>
  factor >= 1 ? "tempo normale" : `−${Math.round((1 - factor) * 100)}% tempo`;

export const formatMinutes = (seconds: number) =>
  seconds % 60
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`
    : `${seconds / 60} min`;

const samePair = ([x, y]: string[], a: string, b: string) => (x === a && y === b) || (x === b && y === a);

export const findRecipe = (t: Talent, a: string, b: string) => t.recipes.find(r => samePair(r.principles, a, b));
export const findSpecial = (t: Talent, a: string, b: string) => t.specials?.find(s => samePair(s.resources, a, b));

// Accoppiamento in ordine (1° con 1°, 2° con 2°…): usato solo come default per le
// preparazioni salvate prima dell'abbinamento manuale e nei test.
export const pairPrinciples = (a: string[], b: string[]) =>
  a.slice(0, b.length).map((x, i) => [x, b[i]] as [string, string]);

export function resolve(
  d: Data,
  p: Player,
  talentId: string,
  a: Component,
  b: Component,
  rnd = Math.random(),
  // coppie di principi scelte dal giocatore; di default in ordine (1° con 1°…)
  pairs: [string, string][] = pairPrinciples(a.principles, b.principles)
): { type: OutcomeType; items: ResultItem[] } {
  const talent = d.talents[talentId];
  const outcome = (r: Recipe | Special): Outcome => ({
    name: r.name,
    description: r.description,
    image: r.image ?? talent.image,
  });

  // La precisione si tira solo se la miscela darebbe almeno una ricetta: così un fallimento
  // dice sempre "combinazione giusta, mano sbagliata" e si può ritentare, mentre una miscela
  // tutta maleodorante resta tale qualunque sia la precisione.
  const failed = rnd * 100 >= successChance(d, p);
  const failure = { type: "failure" as const, items: [{ type: "failure" as const, outcome: d.config.failure, qty: 1 }] };

  const special = findSpecial(talent, a.resource, b.resource);
  if (special)
    return failed ? failure : { type: "success", items: [{ type: "success", outcome: outcome(special), qty: 1 }] };

  // ogni coppia è una ricetta o un maleodorante; le uguali si sommano (×2, ×3)
  const items: ResultItem[] = [];
  for (const [x, y] of pairs) {
    const r = findRecipe(talent, x, y);
    const o = r ? outcome(r) : d.config.stinky;
    const same = items.find(i => i.outcome.name === o.name);
    if (same) same.qty++;
    else items.push({ type: r ? "success" : "stinky", outcome: o, qty: 1 });
  }
  if (!items.length) items.push({ type: "stinky", outcome: d.config.stinky, qty: 1 });
  // prima le ricette riuscite, poi i maleodoranti
  items.sort((i, j) => Number(i.type === "stinky") - Number(j.type === "stinky") || j.qty - i.qty);
  if (failed && items[0].type === "success") return failure;
  return { type: items[0].type, items };
}

// "Pozione di Brace Vitale ×2 + Composto maleodorante" (registro)
export const summary = (items: ResultItem[]) =>
  items.map(i => (i.qty > 1 ? `${i.outcome.name} ×${i.qty}` : i.outcome.name)).join(" + ");
