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
}

export interface Player {
  id: string;
  name: string;
  nfc: string;
  precision: number; // 1, 2 o 3: probabilità di riuscita
  speed: number; // 1, 2 o 3: riduce il tempo di preparazione
  talents: string[]; // id dei talenti appresi (potions, ointments, elixirs…)
}

export interface Outcome {
  name: string;
  description: string;
  image: string;
}

export interface Recipe {
  resources: [string, string];
  name: string;
  description: string;
  image?: string; // se assente usa l'immagine dell'arte
}

export interface Talent {
  name: string;
  description: string;
  image: string;
  color?: string; // colore d'accento dell'app quando si pratica quest'arte (es. "#ff4d6d")
  minutes: number; // tempo di preparazione a velocità 1
  recipes: Recipe[];
}

export interface Config {
  successChance: Record<string, number>; // % di riuscita per livello di precisione
  speedFactor: Record<string, number>; // moltiplicatore del tempo per livello di velocità
  idleSeconds: number;
  stinky: Outcome;
  failure: Outcome;
  logPassword: string;
}

export interface Data {
  config: Config;
  players: Player[];
  resources: Resource[];
  talents: Record<string, Talent>;
}

export type OutcomeType = "success" | "stinky" | "failure";

// I lettori scrivono l'UID in formati diversi (04:A2:…, 04a2…): confrontiamo
// solo lettere e cifre, in maiuscolo.
export const normalizeTag = (s: string) => s.replace(/[^0-9a-z]/gi, "").toUpperCase();

const load = async (file: string) => {
  const r = await fetch(`data/${file}.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`Impossibile caricare data/${file}.json`);
  return r.json();
};

export async function loadData(): Promise<Data> {
  const [config, players, resources, talents] = await Promise.all(
    ["config", "players", "resources", "talents"].map(load)
  );
  return { config, players, resources, talents };
}

export const findPlayer = (d: Data, tag: string) => d.players.find(p => normalizeTag(p.nfc) === tag);

export const findResource = (d: Data, tag: string) =>
  d.resources.find(r => r.nfc.some(n => normalizeTag(n) === tag));

// Livello sconosciuto → valore del livello 1.
export const successChance = (d: Data, p: Player) => d.config.successChance[p.precision] ?? d.config.successChance[1];
export const speedFactor = (d: Data, p: Player) => d.config.speedFactor[p.speed] ?? d.config.speedFactor[1] ?? 1;

// Durata dell'arte (minuti) ridotta dalla velocità del giocatore, in secondi.
export const brewingSeconds = (d: Data, p: Player, talent: string) =>
  Math.round(d.talents[talent].minutes * 60 * speedFactor(d, p));

// bonus della velocità, parallelo a "85% riuscita": "tempo normale", "−25% tempo", "−50% tempo"
export const speedLabel = (factor: number) =>
  factor >= 1 ? "tempo normale" : `−${Math.round((1 - factor) * 100)}% tempo`;

export const formatMinutes = (seconds: number) =>
  seconds % 60
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`
    : `${seconds / 60} min`;

// L'ordine delle risorse non conta.
export const findRecipe = (talent: Talent, a: string, b: string) =>
  talent.recipes.find(({ resources: [x, y] }) => (x === a && y === b) || (x === b && y === a));

export function resolve(
  d: Data,
  p: Player,
  talentId: string,
  a: string,
  b: string,
  rnd = Math.random()
): { type: OutcomeType; outcome: Outcome } {
  if (rnd * 100 >= successChance(d, p)) return { type: "failure", outcome: d.config.failure };
  const talent = d.talents[talentId];
  const r = findRecipe(talent, a, b);
  if (!r) return { type: "stinky", outcome: d.config.stinky };
  return {
    type: "success",
    outcome: { name: r.name, description: r.description, image: r.image ?? talent.image },
  };
}
