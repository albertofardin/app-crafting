// I colori del tema sono variabili CSS con i soli canali RGB ("230 184 92"),
// usate come rgb(var(--x) / alpha): funziona anche su iPad con iOS vecchi,
// che non conoscono color-mix(). Questo converte un colore #esadecimale
// (talents.json, ecc.) nei canali da assegnare a una variabile del tema;
// "var(--x)" passa invariato (è già un insieme di canali).
export const channels = (c: string) => {
  if (c.startsWith("var(")) return c;
  let h = c.replace("#", "");
  if (h.length === 3) h = [...h].map(x => x + x).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isNaN(n) ? c : `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
