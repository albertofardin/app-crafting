// Modifiche fatte dalla pagina admin (cartellini, personaggi): restano nel browser del
// tablet finché il master non esporta i JSON e li copia in public/data/ nel repo.
// Per ogni file si salva anche la versione pubblicata da cui si è partiti (base):
// - il file pubblicato è uguale alle modifiche → sono già nel repo, si cancellano;
// - il file pubblicato è cambiato nel frattempo → le modifiche restano (niente perdite)
//   ma la pagina admin avvisa che partono da una versione vecchia.
import { downloadBlob } from "./log";

export type EditFile = "players" | "resources" | "tools";
type Stored = Partial<Record<EditFile, { base: string; data: unknown }>>;

const KEY = "crafting-edits";
const served: Partial<Record<EditFile, string>> = {};
export const stale = new Set<EditFile>();

const read = (): Stored => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
};
// false = non salvato (spazio del browser esaurito)
const write = (s: Stored) => {
  try {
    if (Object.keys(s).length) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
    return true;
  } catch (e) {
    console.error("Modifiche non salvate", e);
    return false;
  }
};

export function applyEdits<T>(file: EditFile, raw: T): T {
  const json = JSON.stringify(raw);
  served[file] = json;
  const all = read();
  const e = all[file];
  if (!e) return raw;
  if (JSON.stringify(e.data) === json) {
    delete all[file];
    write(all);
    return raw;
  }
  if (e.base !== json) stale.add(file);
  return e.data as T;
}

export function saveEdit(file: EditFile, data: unknown) {
  const all = read();
  all[file] = { base: all[file]?.base ?? served[file] ?? "", data };
  return write(all);
}

export const editedFiles = () => Object.keys(read()) as EditFile[];

export function discardEdits() {
  localStorage.removeItem(KEY);
  location.reload();
}

// Come i file del repo: indentazione 2, liste di valori semplici su una riga.
export const toJson = (x: unknown) =>
  JSON.stringify(x, null, 2).replace(/\[\n\s+([^[\]{}]*?)\n\s*\]/g, (_, inner: string) => `[${inner.split(/,\n\s+/).join(", ")}]`) + "\n";

// Menu di condivisione del dispositivo (Mail, Gmail, Drive, AirDrop…); dove non c'è
// o non accetta i JSON (Chrome Android) i file si scaricano.
export async function shareEdits() {
  const all = read();
  const files = editedFiles().map(f => new File([toJson(all[f]!.data)], `${f}.json`, { type: "application/json" }));
  if (navigator.canShare?.({ files })) {
    try {
      return await navigator.share({ files, title: "Dati del laboratorio" });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // il master ha chiuso il menu
    }
  }
  files.forEach(f => downloadBlob(f, f.name));
}
