// Tipi e logica dei dati in public/data/*.json (modificabili a mano).

export type Rarita = "comune" | "non comune" | "rara" | "leggendaria";

export interface Risorsa {
  id: string;
  nfc: string[]; // più copie fisiche dello stesso cartellino → più UID
  nome: string;
  tipo: "vegetale" | "animale";
  rarita: Rarita;
  descrizione: string;
  immagine: string;
}

export interface Giocatore {
  id: string;
  nome: string;
  nfc: string;
  miscelatore: number; // 1, 2 o 3: probabilità di riuscita
  maniVeloci: number; // 1, 2 o 3: tempo di preparazione
  azioni: string[]; // id delle azioni abilitate (pozioni, unguenti, elisir…)
}

export interface Esito {
  nome: string;
  descrizione: string;
  immagine: string;
}

export interface Ricetta {
  risorse: [string, string];
  nome: string;
  descrizione: string;
  immagine?: string; // se assente usa l'immagine dell'azione
}

export interface Azione {
  nome: string;
  descrizione: string;
  immagine: string;
  colore?: string; // colore d'accento dell'app quando si pratica quest'arte (es. "#ff4d6d")
  ricette: Ricetta[];
}

export interface Config {
  tempiManiVeloci: Record<string, number>; // secondi per livello
  probabilitaMiscelatore: Record<string, number>;
  inattivitaSecondi: number;
  maleodorante: Esito;
  fallimento: Esito;
  passwordRegistro: string;
}

export interface Dati {
  config: Config;
  giocatori: Giocatore[];
  risorse: Risorsa[];
  azioni: Record<string, Azione>;
}

export type TipoEsito = "successo" | "maleodorante" | "fallito";

// I lettori scrivono l'UID in formati diversi (04:A2:…, 04a2…): confrontiamo
// solo lettere e cifre, in maiuscolo.
export const normalizzaTag = (s: string) =>
  s.replace(/[^0-9a-z]/gi, "").toUpperCase();

const carica = async (file: string) => {
  const r = await fetch(`data/${file}.json`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`Impossibile caricare data/${file}.json`);
  return r.json();
};

export async function caricaDati(): Promise<Dati> {
  const [config, giocatori, risorse, azioni] = await Promise.all(
    ["config", "giocatori", "risorse", "ricette"].map(carica)
  );
  return { config, giocatori, risorse, azioni };
}

export const trovaGiocatore = (d: Dati, tag: string) =>
  d.giocatori.find(g => normalizzaTag(g.nfc) === tag);

export const trovaRisorsa = (d: Dati, tag: string) =>
  d.risorse.find(r => r.nfc.some(n => normalizzaTag(n) === tag));

// Uguale per tutte le azioni: dipende solo dal livello "Mani veloci".
// Livello sconosciuto → tempo del livello 1.
export const tempoPreparazione = (d: Dati, g: Giocatore) =>
  d.config.tempiManiVeloci[g.maniVeloci] ?? d.config.tempiManiVeloci[1];

export const minuti = (secondi: number) =>
  secondi % 60 ? `${Math.floor(secondi / 60)}:${String(secondi % 60).padStart(2, "0")} min` : `${secondi / 60} min`;

// L'ordine delle risorse non conta.
export const trovaRicetta = (az: Azione, a: string, b: string) =>
  az.ricette.find(
    ({ risorse: [x, y] }) => (x === a && y === b) || (x === b && y === a)
  );

export function risolvi(
  d: Dati,
  g: Giocatore,
  azione: string,
  a: string,
  b: string,
  rnd = Math.random()
): { tipo: TipoEsito; esito: Esito } {
  const prob = d.config.probabilitaMiscelatore[g.miscelatore] ?? 100;
  if (rnd * 100 >= prob) return { tipo: "fallito", esito: d.config.fallimento };
  const az = d.azioni[azione];
  const r = trovaRicetta(az, a, b);
  if (!r) return { tipo: "maleodorante", esito: d.config.maleodorante };
  return {
    tipo: "successo",
    esito: {
      nome: r.nome,
      descrizione: r.descrizione,
      immagine: r.immagine ?? az.immagine,
    },
  };
}
