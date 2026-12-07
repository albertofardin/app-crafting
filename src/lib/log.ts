// Registro delle preparazioni. Il browser non può scrivere file da solo:
// il registro vive in localStorage; si consulta, si scarica come JSON e si
// azzera dalla schermata Registro (pulsante in basso a destra nell'attesa,
// protetto da password).
import type { OutcomeType } from "./data";

export interface LogEntry {
  date: string; // ISO 8601
  player: { id: string; name: string };
  talent: string; // id del talento, oppure "analysis" per un esame
  resources: { id: string; name: string; tag: string; tool?: string; principles?: string[] }[];
  triplets?: string[][]; // terzetti di principi formati dal giocatore
  precision: number;
  speed: number;
  focus: number;
  durationSeconds: number;
  // wasted = uno strumento non ha ricavato nulla e la risorsa è andata persa
  // analysis = esame di una risorsa (result: i principi rivelati)
  outcome: OutcomeType | "cancelled" | "wasted" | "analysis";
  result: string | null; // es. "Pozione di Cura ×2 + Composto maleodorante"
  accident?: { id: string; title: string; call: string }; // incidente subito a fine preparazione
}

const KEY = "crafting-log";

// Versione del formato dei dati salvati sul tablet. Quando cambia, registro e
// preparazione in corso delle versioni precedenti vengono eliminati (formato
// incompatibile: coppie di principi, ricette speciali, fallimento sull'intera miscela).
const SCHEMA_KEY = "crafting-schema";
const SCHEMA = "3";
export function resetOldData(keys: string[]) {
  try {
    if (localStorage.getItem(SCHEMA_KEY) === SCHEMA) return;
    [KEY, ...keys].forEach(k => localStorage.removeItem(k));
    localStorage.setItem(SCHEMA_KEY, SCHEMA);
  } catch {
    // localStorage non disponibile: niente da pulire
  }
}

export function readLog(): LogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function writeLog(entry: LogEntry) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readLog(), entry]));
  } catch (e) {
    console.error("Registro non salvato", e, entry);
  }
}

// copiata da arcanadomine (src/lib/utils/downloadUrl.ts)
export function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(href);
}

export const exportLog = () =>
  downloadBlob(
    new Blob([JSON.stringify(readLog(), null, 2)], { type: "application/json" }),
    `crafting-log-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`
  );

export function clearLog() {
  localStorage.removeItem(KEY);
}
