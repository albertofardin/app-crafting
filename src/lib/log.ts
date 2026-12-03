// Registro delle preparazioni. Il browser non può scrivere file da solo:
// il registro vive in localStorage; si consulta, si scarica come JSON e si
// azzera dalla schermata Registro (pulsante in basso a destra nell'attesa,
// protetto da password).

export interface VoceLog {
  data: string; // ISO 8601
  giocatore: { id: string; nome: string };
  azione: string;
  risorse: { id: string; nome: string; tag: string }[];
  miscelatore: number;
  maniVeloci?: number; // assente nelle voci registrate prima della sua introduzione
  durataSecondi: number;
  esito: "successo" | "maleodorante" | "fallito" | "annullato";
  risultato: string | null;
}

const KEY = "crafting-log";

export function leggiLog(): VoceLog[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function scriviLog(voce: VoceLog) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...leggiLog(), voce]));
  } catch (e) {
    console.error("Registro non salvato", e, voce);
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

export const esportaLog = () =>
  downloadBlob(
    new Blob([JSON.stringify(leggiLog(), null, 2)], {
      type: "application/json",
    }),
    `crafting-log-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.json`
  );

export function azzeraLog() {
  localStorage.removeItem(KEY);
}
