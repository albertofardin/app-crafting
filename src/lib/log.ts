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
  focus?: number; // solo nelle voci vecchie: ora è tutto nella precisione
  durationSeconds: number;
  // wasted = uno strumento non ha ricavato nulla e la risorsa è andata persa
  // analysis = esame di una risorsa (result: i principi rivelati)
  // discarded = principi avanzati e lasciati (result: i loro nomi)
  outcome: OutcomeType | "cancelled" | "wasted" | "analysis" | "discarded";
  result: string | null; // es. "Pozione di Cura ×2 + Composto maleodorante"
  accident?: { id: string; title: string; call: string }; // incidente subito a fine preparazione
}

const KEY = "crafting-log";
const BACKUP = "crafting-log-backup"; // ultimo registro azzerato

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

// false = non salvata (di solito spazio del browser esaurito): l'app avvisa il master
export function writeLog(entry: LogEntry) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readLog(), entry]));
    return true;
  } catch (e) {
    console.error("Registro non salvato", e, entry);
    return false;
  }
}

// copiata da arcanadomine (src/lib/utils/downloadUrl.ts)
export function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = fileName;
  a.click();
  // revocato subito, alcuni browser (Safari) annullano il download
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

const download = (json: string, name: string) =>
  downloadBlob(
    new Blob([json], { type: "application/json" }),
    `${name}-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`
  );

export const exportLog = () => download(JSON.stringify(readLog(), null, 2), "crafting-log");

// copia di riserva dell'ultimo registro azzerato (null = nessuna)
export const hasBackup = () => !!localStorage.getItem(BACKUP);
export const exportBackup = () => download(localStorage.getItem(BACKUP) ?? "[]", "crafting-log-riserva");

// Prima di cancellare sposta il registro nella copia di riserva: se il download
// non è partito (es. app installata su iPad) le voci si possono ancora scaricare.
export function clearLog() {
  const log = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  if (log) localStorage.setItem(BACKUP, log);
}
