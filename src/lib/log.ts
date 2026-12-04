// Registro delle preparazioni. Il browser non può scrivere file da solo:
// il registro vive in localStorage; si consulta, si scarica come JSON e si
// azzera dalla schermata Registro (pulsante in basso a destra nell'attesa,
// protetto da password).
import type { OutcomeType } from "./data";

export interface LogEntry {
  date: string; // ISO 8601
  player: { id: string; name: string };
  talent: string;
  // tool e principles assenti nelle voci registrate prima degli strumenti
  resources: { id: string; name: string; tag: string; tool?: string; principles?: string[] }[];
  pairs?: [string, string][]; // coppie di principi scelte dal giocatore (assente nelle voci più vecchie)
  precision: number;
  speed?: number; // assente nelle voci registrate prima della sua introduzione
  durationSeconds: number;
  // wasted = uno strumento non ha ricavato nulla e la risorsa è andata persa
  outcome: OutcomeType | "cancelled" | "wasted";
  result: string | null; // es. "Pozione di Brace Vitale ×2 + Composto maleodorante"
  accident?: { id: string; title: string; call: string }; // incidente subito a fine preparazione
}

const KEY = "crafting-log";

// Voci scritte dalla versione 0.2 (chiavi in italiano): convertite alla lettura,
// così il registro già presente sul tablet non si perde.
const OLD_TALENTS: Record<string, string> = { pozioni: "potions", unguenti: "ointments", elisir: "elixirs" };
const OLD_OUTCOMES: Record<string, LogEntry["outcome"]> = {
  successo: "success",
  maleodorante: "stinky",
  fallito: "failure",
  annullato: "cancelled",
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const migrate = (v: any): LogEntry =>
  "data" in v
    ? {
        date: v.data,
        player: { id: v.giocatore.id, name: v.giocatore.nome },
        talent: OLD_TALENTS[v.azione] ?? v.azione,
        resources: v.risorse.map((r: { id: string; nome: string; tag: string }) => ({ id: r.id, name: r.nome, tag: r.tag })),
        precision: v.miscelatore,
        speed: v.maniVeloci,
        durationSeconds: v.durataSecondi,
        outcome: OLD_OUTCOMES[v.esito] ?? v.esito,
        result: v.risultato,
      }
    : "action" in v // voci di prova con la chiave "action", prima di "talent"
      ? (({ action, ...rest }) => ({ ...rest, talent: action }))(v)
      : v;

export function readLog(): LogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]").map(migrate);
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
