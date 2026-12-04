// Incidenti di laboratorio (public/data/accidents.json): ogni tanto, a fine
// preparazione e prima dei risultati, il personaggio subisce una chiamata.
// Ogni personaggio ha un contatore delle preparazioni completate; la soglia è
// estratta a caso tra minBrews e maxBrews e, dopo l'incidente, si estrae di nuovo.
// L'incidente è casuale e mai uguale all'ultimo dello stesso personaggio.
// Il contatore vive nel localStorage del tablet (non si azzera con il registro).
import type { Accident, Accidents } from "./data";

export interface Counter {
  count: number; // preparazioni completate dall'ultimo incidente
  next: number; // soglia: l'incidente arriva alla preparazione numero `next`
  last?: string; // id dell'ultimo incidente subito
}

const KEY = "crafting-accidents";

export const threshold = (a: Accidents, rnd = Math.random()) =>
  a.minBrews + Math.floor(rnd * (a.maxBrews - a.minBrews + 1));

// Una preparazione completata: aggiorna il contatore e dice se scatta un incidente.
export function rollAccident(
  a: Accidents,
  c: Counter | undefined,
  rnd: () => number = Math.random
): { counter: Counter; accident?: Accident } {
  const cur: Counter = c ?? { count: 0, next: threshold(a, rnd()) };
  const count = cur.count + 1;
  if (!a.list.length || count < cur.next) return { counter: { ...cur, count } };
  const pool = a.list.length > 1 ? a.list.filter(x => x.id !== cur.last) : a.list;
  const accident = pool[Math.floor(rnd() * pool.length)];
  return { counter: { count: 0, next: threshold(a, rnd()), last: accident.id }, accident };
}

const read = (): Record<string, Counter> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
};

// usata dall'app a fine preparazione
export function nextAccident(a: Accidents, playerId: string): Accident | undefined {
  const all = read();
  const { counter, accident } = rollAccident(a, all[playerId]);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [playerId]: counter }));
  } catch (e) {
    console.error("Contatore incidenti non salvato", e);
  }
  return accident;
}
