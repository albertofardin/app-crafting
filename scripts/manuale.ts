// Manuale per i master (PDF A4 orizzontale): regole, screenshot dell'app e tutte
// le tabelle di risorse, strumenti, principi e ricette, con le immagini.
// Spoiler totale: NON è per i giocatori.
//
//   bun run manuale            (fa la build e poi genera "manuale/Manuale Alchimia.pdf")
//
// Va rilanciato dopo ogni modifica ai JSON in public/data/. Serve Google Chrome
// (o Chromium): percorso di default per macOS, altrimenti variabile CHROME=/percorso.
// Gli screenshot si fanno sull'app vera (dist/ servita da vite preview) pilotata
// via DevTools Protocol, simulando le scansioni NFC come un lettore a tastiera.
import { spawn, type Subprocess } from "bun";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { pathToFileURL } from "url";
import { GLYPH } from "../src/components/PrincipleBadge";
import {
  brewingSeconds,
  findRecipe,
  findSpecial,
  formatMinutes,
  resolve,
  speedLabel,
  type Data,
  type Player,
  type Resource,
  type ResultItem,
  type Tool,
} from "../src/lib/data";

const ROOT = join(import.meta.dir, "..");
const PUBLIC = join(ROOT, "public");
const OUT_DIR = join(ROOT, "manuale");
const OUT = join(OUT_DIR, "Manuale Alchimia.pdf");
const PORT = 4319;
const WORK_MS = 3500; // come in App.tsx: durata della lavorazione di un componente
const CHROME =
  process.env.CHROME ??
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);

// ── dati ────────────────────────────────────────────────────────────────────
const json = (f: string) =>
  JSON.parse(readFileSync(join(PUBLIC, "data", f), "utf8"));
const d: Data = {
  config: json("config.json"),
  players: json("players.json"),
  resources: json("resources.json"),
  tools: json("tools.json"),
  principles: json("principles.json"),
  talents: json("talents.json"),
  accidents: json("accidents.json"),
};
const talentIds = Object.keys(d.talents);
const tool = (id: string) => d.tools.find((t) => t.id === id)!;
const principle = (id: string) =>
  d.principles.find((p) => p.id === id) ?? { id, name: id, color: "#9d94ab" };
const PERFECT: Player = {
  id: "x",
  name: "x",
  nfc: "x",
  precision: 3,
  speed: 1,
  talents: talentIds,
};

// lavorazioni possibili: risorsa + strumento che dà almeno un principio
type Comp = { r: Resource; tool: Tool; ps: string[] };
const comps: Comp[] = d.resources
  .flatMap((r) =>
    d.tools.map((t) => ({ r, tool: t, ps: r.principles[t.id] ?? [] })),
  )
  .filter((c) => c.ps.length);
const empty = d.resources.flatMap((r) =>
  d.tools
    .filter((t) => !(r.principles[t.id] ?? []).length)
    .map((t) => ({ r, tool: t })),
);
const allPairs: [Comp, Comp][] = comps.flatMap((a, i) =>
  comps.slice(i).map((b) => [a, b] as [Comp, Comp]),
);
// realizzabili al tavolo: due cartellini diversi (la stessa risorsa due volte solo se ne esistono più copie)
const realPairs = allPairs.filter(
  ([a, b]) => a.r.id !== b.r.id || a.r.nfc.length > 1,
);
const comp = (c: Comp) => ({
  tool: c.tool.id,
  resource: c.r.id,
  principles: c.ps,
});
// abbinamenti possibili tra i principi di due componenti (ogni principio al massimo una volta, almeno una coppia)
const matchings = (n: number, m: number): [number, number][][] => {
  const out: [number, number][][] = [];
  const go = (i: number, used: number[], acc: [number, number][]) => {
    if (i === n) return void (acc.length && out.push(acc));
    go(i + 1, used, acc);
    for (let j = 0; j < m; j++)
      if (!used.includes(j)) go(i + 1, [...used, j], [...acc, [i, j]]);
  };
  go(0, [], []);
  return out;
};
// l'abbinamento di un esperto: più oggetti riusciti possibile, poi più coppie
const bestPairing = (talent: string, [a, b]: [Comp, Comp]) => {
  let best = {
    m: [] as [number, number][],
    r: resolve(d, PERFECT, talent, comp(a), comp(b), 0),
    score: -1,
  };
  for (const m of matchings(a.ps.length, b.ps.length)) {
    const r = resolve(
      d,
      PERFECT,
      talent,
      comp(a),
      comp(b),
      0,
      m.map(([i, j]) => [a.ps[i], b.ps[j]]),
    );
    const score =
      r.items.reduce(
        (s, it) => s + (it.type === "success" ? 100 * it.qty : 0),
        0,
      ) + m.length;
    if (score > best.score) best = { m, r, score };
  }
  return best;
};
const outcome = (talent: string, pr: [Comp, Comp]) => bestPairing(talent, pr).r;
// quante volte al massimo una ricetta (coppia x+y) si ottiene da due componenti
const count = (ps: string[], x: string) => ps.filter((p) => p === x).length;
const maxQty = ([x, y]: string[], a: string[], b: string[]) =>
  x === y
    ? Math.min(count(a, x), count(b, x))
    : Math.min(count(a, x), count(b, y)) + Math.min(count(a, y), count(b, x));
const compName = (c: Comp) => `${c.r.name} <i>(${c.tool.name})</i>`;

// statistiche per talento (stessa logica di check-data)
const stats = Object.fromEntries(
  talentIds.map((id) => {
    const t = d.talents[id];
    let pairs = 0;
    let stinky = 0;
    for (const [a, b] of allPairs) {
      if (findSpecial(t, a.r.id, b.r.id)) continue;
      for (const [x, y] of a.ps.flatMap((x) =>
        b.ps.map((y) => [x, y] as const),
      )) {
        pairs++;
        if (!findRecipe(t, x, y)) stinky++;
      }
    }
    // per ogni risultato: quante combinazioni realizzabili lo danno
    const found = new Map<string, { pr: [Comp, Comp]; qty: number }[]>();
    for (const pr of realPairs) {
      if (findSpecial(t, pr[0].r.id, pr[1].r.id)) continue; // lì vale la ricetta speciale
      for (const rc of t.recipes) {
        const qty = maxQty(rc.principles, pr[0].ps, pr[1].ps);
        if (qty)
          found.set(rc.name, [...(found.get(rc.name) ?? []), { pr, qty }]);
      }
    }
    // ...e 3 esempi il più possibile diversi tra loro (risorse non ancora citate)
    const uses = new Map<string, { n: number; ex: string[] }>();
    for (const [name, xs] of found) {
      const seen = new Set<string>();
      const rest = [...xs];
      const ex: string[] = [];
      const novelty = (x: { pr: [Comp, Comp]; qty: number }) =>
        x.pr.filter((c) => !seen.has(c.r.id)).length * 2 + (x.qty > 1 ? 1 : 0);
      while (ex.length < 3 && rest.length) {
        rest.sort((a, b) => novelty(b) - novelty(a));
        const x = rest.shift()!;
        x.pr.forEach((c) => seen.add(c.r.id));
        ex.push(
          `${compName(x.pr[0])} + ${compName(x.pr[1])}${x.qty > 1 ? ` <b>fino a ×${x.qty}</b>` : ""}`,
        );
      }
      uses.set(name, { n: xs.length, ex });
    }
    return [id, { pct: Math.round((100 * stinky) / Math.max(pairs, 1)), uses }];
  }),
);

// ── HTML ────────────────────────────────────────────────────────────────────
const chunks = <T,>(xs: T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const img = (p: string) => pathToFileURL(join(PUBLIC, p)).href;
const glyph = (id: string, cls = "gl") => {
  const p = principle(id);
  return `<span class="${cls}" title="${esc(p.name)}" style="--c:${p.color}"><svg viewBox="0 0 40 40"><path d="${GLYPH[id] ?? "M20 7 A13 13 0 1 1 19.99 7 Z"}" fill="none" stroke="${p.color}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`;
};
const pchip = (id: string, n?: number, cls = "") =>
  `<span class="pc ${cls}">${n != null ? `<small>${n}</small>` : ""}${glyph(id)}${esc(principle(id).name)}</span>`;
// ogni principio si ricava da un solo tipo di risorsa; le leggendarie possono sconfinare (✦)
const plural = (type: string) => type.replace(/e$/, "i");
const types = [...new Set(d.resources.map((r) => r.type))];
const crosses = (r: { type: string }, id: string) => {
  const t = principle(id).type;
  return !!t && t !== r.type;
};
const rchip = (r: { type: string }, id: string) =>
  crosses(r, id) ? pchip(id, undefined, "x") : pchip(id);
const RARITY: Record<string, string> = {
  comune: "#8a8172",
  "non comune": "#2f9e5f",
  rara: "#2a7bd4",
  leggendaria: "#c98a12",
};
const rarity = (r: string) =>
  `<span class="chip" style="--c:${RARITY[r] ?? "#888"}">${esc(r)}</span>`;
const tag = (s: string) => `<code>${esc(s)}</code>`;
const talentChip = (id: string) =>
  `<span class="chip" style="--c:${d.talents[id]?.color ?? "#888"}">${esc(d.talents[id]?.name ?? id)}</span>`;
const levels = (o: Record<string, number>) => Object.keys(o).sort();

function html(shots: { file: string; title: string; text: string }[]) {
  const font = (fam: string, w: number) =>
    `@font-face{font-family:${fam};font-weight:${w};src:url(${pathToFileURL(join(ROOT, "node_modules/@fontsource", fam.toLowerCase(), "files", `${fam.toLowerCase()}-latin-${w}-normal.woff2`)).href})}`;
  const today = new Date().toLocaleDateString("it-IT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const sections: string[] = [];
  const toc: [string, string][] = [];
  const section = (id: string, title: string, body: string, cls = "") => {
    toc.push([id, title]);
    sections.push(
      `<section id="${id}" class="${cls}"><h1>${esc(title)}</h1>${body}</section>`,
    );
  };

  const c = d.config;
  // esiti fissi (stanno nella pagina delle regole)
  const outcomes = [
    [
      "Maleodorante",
      c.stinky,
      "Coppia di principi senza ricetta nel talento scelto. Non dipende dalla precisione: <b>quella combinazione darà sempre e solo questo</b>. È un oggetto vero, da consegnare al giocatore. Per ottenere altro bisogna cambiare risorse o strumenti.",
    ],
    [
      "Fallimento",
      c.failure,
      `La miscela avrebbe dato almeno una ricetta, ma il tiro di precisione è andato male (riuscita: ${levels(
        c.successChance,
      )
        .map((l) => `livello ${l} ${c.successChance[l]}%`)
        .join(
          ", ",
        )}). <b>Le risorse sono perse</b>, nessun oggetto. La combinazione è giusta: con nuove copie delle stesse risorse e gli stessi strumenti si può ritentare.`,
    ],
  ].map(
    ([
      title,
      o,
      text,
    ]) => `<div class="card outcome"><img class="dark" src="${img((o as { image: string }).image)}"/><div>
        <h2>${title}</h2><p><b>${esc((o as { name: string }).name)}</b></p><p class="small">${esc((o as { description: string }).description)}</p><p>${text}</p></div></div>`,
  );

  // regole
  section(
    "regole",
    "Come funziona",
    `<div class="cols">
      <div>
        <h3>Il percorso del giocatore</h3>
        <ol>
          <li>Avvicina il proprio <b>cartellino personaggio</b> (ricettario) al lettore.</li>
          <li>Sceglie un <b>talento</b> tra quelli appresi; gli altri compaiono bloccati, per spingere a far crescere il personaggio.</li>
          <li>Per ognuno dei <b>due componenti</b>: scansiona uno <b>strumento</b>, poi una <b>risorsa</b>. Dopo ${WORK_MS / 1000} secondi di lavorazione compaiono i <b>principi</b> estratti (comune ${c.principlesPerRarity.comune}, non comune ${c.principlesPerRarity["non comune"]}, rara ${c.principlesPerRarity.rara}, leggendaria ${c.principlesPerRarity.leggendaria}): ${types.map((t) => `le ${esc(plural(t))} danno ${d.principles.filter((p) => p.type === t).map((p) => esc(p.name)).join(", ")}`).join("; ")} (eccezione: le leggendarie). Un altro strumento scansionato prima della risorsa sostituisce il precedente.</li>
          <li>Se lo strumento <b>non ricava nulla</b> la risorsa è persa (nel registro: “sprecata”) e il riquadro si riapre per riprovare.</li>
          <li><b>Abbina i principi</b>: il giocatore unisce a mano un principio del primo componente con uno del secondo (tocca uno da una parte e uno dall'altra). Ogni principio si usa una volta; si può lasciarne qualcuno spaiato, ma l'app avverte che andrà <b>perduto</b>. Serve almeno una coppia. <b>Nessun suggerimento</b>: l'app non dice quali coppie sono ricette. Fino a qui si può tornare indietro senza perdere le risorse lavorate.</li>
          <li><b>Avvia il miscelatore</b>: parte il tempo di preparazione. L'esito si scopre solo alla fine.</li>
        </ol>
        <h3>Maleodorante e fallimento</h3>${outcomes[0]}
      </div>
      <div>
        <h3>L'esito</h3>
        <ul>
          <li>Ogni coppia di principi è una <b>ricetta del talento scelto</b> oppure un <b>composto maleodorante</b>. Coppie uguali si sommano (×2, ×3): una miscela può dare più oggetti insieme.</li>
          <li>Le <b>ricette speciali</b> valgono per una precisa coppia di risorse, con qualunque strumento: hanno la precedenza e danno un solo risultato.</li>
          <li>La <b>precisione</b> si tira a fine preparazione e solo se la miscela darebbe almeno una ricetta. Se fallisce: <b>fallimento</b>, le risorse sono perse ma la combinazione era giusta, si può ritentare con nuove copie delle stesse risorse.</li>
          <li>Il <b>maleodorante</b> non dipende dalla precisione: quella coppia di principi darà <b>sempre</b> e solo un composto maleodorante (oggetto vero, consegnato al giocatore). Per avere altro bisogna cambiare risorse o strumenti.</li>
          <li>Più alta la <b>velocità</b>, più breve la preparazione.</li>
        </ul>
        <h3>Per i master</h3>
        <ul>
          <li>Il tablet torna da solo all'attesa dopo ${c.idleSeconds} secondi di inattività (non durante la preparazione); una preparazione in corso sopravvive al ricaricamento della pagina.</li>
          <li>Il <b>registro</b> (pulsante in basso a destra nella schermata di attesa, password ${tag(c.logPassword)}) elenca ogni preparazione: data, giocatore, talento, risorse con il loro cartellino, esito.</li>
          <li>I dati stanno in <code>public/data/*.json</code>; dopo averli modificati: <code>bun run check-data</code>, poi <code>bun run manuale</code> per rigenerare questo documento.</li>
        </ul>
        <div style="margin-top:4mm">${outcomes[1]}</div>
      </div>
    </div>`,
  );

  // schermate
  section(
    "schermate",
    "Le schermate",
    `<div class="shots">${shots
      .map(
        (s) =>
          `<figure><img src="${pathToFileURL(s.file).href}"/><figcaption><b>${esc(s.title)}</b> ${s.text}</figcaption></figure>`,
      )
      .join("")}</div>`,
  );

  // parametri e giocatori
  const speeds = levels(c.speedFactor);
  section(
    "parametri",
    "Parametri e personaggi",
    `<div class="cols">
      <div>
        <h3>Precisione</h3>
        <table><tr><th>Livello</th><th>Probabilità di riuscita</th></tr>
        ${levels(c.successChance)
          .map((l) => `<tr><td>${l}</td><td>${c.successChance[l]}%</td></tr>`)
          .join("")}</table>
      </div>
      <div>
        <h3>Velocità: tempi di preparazione</h3>
        <table><tr><th>Livello</th>${talentIds.map((id) => `<th>${esc(d.talents[id].name)}</th>`).join("")}</tr>
        ${speeds
          .map(
            (l) =>
              `<tr><td>${l} <small>(${speedLabel(c.speedFactor[l])})</small></td>${talentIds
                .map(
                  (id) =>
                    `<td>${formatMinutes(Math.round(d.talents[id].minutes * 60 * c.speedFactor[l]))}</td>`,
                )
                .join("")}</tr>`,
          )
          .join("")}</table>
      </div>
    </div>
    <p class="note">Principi per rarità: ${Object.entries(c.principlesPerRarity)
      .map(([k, v]) => `${k} ${v}`)
      .join(
        " · ",
      )}. Obiettivo maleodoranti: ${c.stinkyTarget}% delle coppie di principi possibili (${talentIds.map((id) => `${esc(d.talents[id].name)} ${stats[id].pct}%`).join(", ")}).</p>
    <h3>Personaggi</h3>
    <table><tr><th>Nome</th><th>Cartellino</th><th>Precisione</th><th>Velocità</th><th>Talenti appresi e tempi</th><th>Incidenti</th></tr>
    ${d.players
      .map(
        (
          p,
        ) => `<tr><td><b>${esc(p.name)}</b> <small>${esc(p.id)}</small></td><td>${tag(p.nfc)}</td>
        <td>${p.precision} <small>(${c.successChance[p.precision] ?? "?"}%)</small></td>
        <td>${p.speed} <small>(${speedLabel(c.speedFactor[p.speed] ?? 1)})</small></td>
        <td>${p.talents.map((t) => `${talentChip(t)} ${formatMinutes(brewingSeconds(d, p, t))}`).join(" &nbsp; ")}</td>
        <td>${p.accidents ? `<small>sì</small>` : `<b>esonerato</b>`}</td></tr>`,
      )
      .join("")}</table>`,
  );

  // incidenti
  const A = d.accidents;
  section(
    "incidenti",
    "Incidenti di laboratorio",
    `<div class="cols">
      <div>
        <h3>Come funzionano</h3>
        <ul>
          <li>Ogni personaggio ha un <b>contatore</b> delle preparazioni portate a termine (riuscite, maleodoranti o fallite; non quelle annullate).</li>
          <li>Quando il contatore raggiunge una <b>soglia estratta a caso tra ${A.minBrews} e ${A.maxBrews}</b>, a fine preparazione e <b>prima dei risultati</b> compare un incidente. Poi il contatore riparte da zero con una nuova soglia casuale.</li>
          <li>L'incidente è estratto a caso tra i ${A.list.length} disponibili e <b>non è mai uguale all'ultimo</b> subito dallo stesso personaggio: due giocatori alla stessa preparazione non vedono per forza lo stesso effetto, né lo vedono allo stesso momento.</li>
          <li>Il giocatore legge l'incidente e preme <b>Vedi risultati</b>: prende nota dei risultati e poi <b>subisce la chiamata</b>.</li>
          <li>Solo i personaggi con <code>"accidents": true</code> in <code>players.json</code> subiscono incidenti; con <code>false</code> sono <b>esonerati</b> (il contatore non avanza). Esonerati ora: ${
            d.players
              .filter((p) => !p.accidents)
              .map((p) => esc(p.name))
              .join(", ") || "<i>nessuno</i>"
          }.</li>
        </ul>
      </div>
      <div>
        <h3>Per i master</h3>
        <ul>
          <li>Il registro segna l'incidente sotto il risultato (⚠ e la chiamata).</li>
          <li>I contatori stanno nel browser del tablet: ogni tablet conta per conto suo e “Azzera registro” non li azzera (si azzerano solo cancellando i dati del sito).</li>
          <li>Incidenti e intervallo si modificano in <code>public/data/accidents.json</code>: <code>minBrews</code>, <code>maxBrews</code> e la lista <code>list</code> (<code>id</code>, <code>title</code>, <code>text</code>, <code>call</code>). Poi <code>bun run check-data</code>.</li>
        </ul>
      </div>
    </div>
    <h3>Gli incidenti</h3>
    <table class="accidents"><colgroup><col style="width:48mm"><col><col style="width:62mm"></colgroup>
    <tr><th>Incidente</th><th>Cosa legge il giocatore</th><th>Chiamata</th></tr>
    ${A.list.map((x) => `<tr><td><b>${esc(x.title)}</b> <small>${esc(x.id)}</small></td><td>${esc(x.text)}</td><td class="call">${esc(x.call)}</td></tr>`).join("")}</table>`,
  );

  // strumenti
  section(
    "strumenti",
    "Strumenti",
    `<div class="tools">${d.tools
      .map((t) => {
        const none = empty.filter((e) => e.tool.id === t.id);
        return `<div class="card tool" style="--c:${t.color}"><img src="${img(t.image)}"/>
        <h2>${esc(t.name)}</h2><p class="verb">${esc(t.verb)} · durante la lavorazione: “${esc(t.working)}…”</p>
        <p>Cartellino ${t.nfc.map(tag).join(" ")}</p>
        <p class="small">${none.length ? `Non ricava nulla da: <b>${none.map((e) => esc(e.r.name)).join(", ")}</b>` : "Ricava principi da tutte le risorse."}</p></div>`;
      })
      .join("")}</div>`,
  );

  // principi: tipi di ricetta in base al tipo dei due principi
  const kindOf = (ps: string[]) =>
    ps
      .map((p) => principle(p).type)
      .sort()
      .join("+");
  const kinds = types
    .flatMap((a, i) => types.slice(i).map((b) => [a, b]))
    .map(([a, b]) => ({
      key: [a, b].sort().join("+"),
      label:
        a === b
          ? `${esc(plural(a))} + ${esc(plural(a))}: due risorse ${esc(plural(a))}`
          : `mista: una risorsa ${esc(a)} e una ${esc(b)}`,
    }));
  section(
    "principi",
    "Principi",
    `<div class="rule"><div><b>Regola dei principi</b><ul>${types
      .map(
        (t) =>
          `<li>dalle risorse <b>${plural(t)}</b>: ${d.principles
            .filter((p) => p.type === t)
            .map((p) => pchip(p.id))
            .join("")}</li>`,
      )
      .join("")}<li>le <b>leggendarie</b> fanno eccezione e possono dare anche principi dell'altro tipo (<span class="pc x"></span> nelle tabelle)</li></ul></div>
      <div><b>Quindi il tipo di ricetta dice quali risorse servono</b>
      <table class="kinds"><tr><th>Ricetta</th>${talentIds.map((id) => `<th>${esc(d.talents[id].name)}</th>`).join("")}</tr>
      ${kinds
        .map(
          (k) =>
            `<tr><td>${k.label}</td>${talentIds.map((id) => `<td>${d.talents[id].recipes.filter((r) => kindOf(r.principles) === k.key).length}</td>`).join("")}</tr>`,
        )
        .join("")}</table></div></div>
    <p class="note">Da quali lavorazioni (risorsa + strumento) si ottiene ogni principio; ×2 o ×3 se la stessa lavorazione lo dà più volte, ✦ se viene da una leggendaria di un altro tipo. Per una ricetta X + Y servono un componente che dia X e uno che dia Y.</p>
    <table class="sources"><tr><th>Principio</th><th>Si ottiene da</th></tr>
    ${types
      .map(
        (t) =>
          `<tr class="group"><td colspan="2">Dalle risorse ${plural(t)}</td></tr>` +
          d.principles
            .filter((p) => p.type === t)
            .map((p) => {
              const src = comps.flatMap((cp) => {
                const n = count(cp.ps, p.id);
                return n ? [`${crosses(cp.r, p.id) ? "✦ " : ""}${compName(cp)}${n > 1 ? ` <b>×${n}</b>` : ""}`] : [];
              });
              return `<tr><td class="nowrap">${pchip(p.id)}</td><td>${src.length ? src.join(" · ") : "<i>da nessuna lavorazione</i>"}</td></tr>`;
            })
            .join(""),
      )
      .join("")}</table>`,
  );

  // matrice risorse × strumenti
  section(
    "matrice",
    "Matrice risorse × strumenti",
    `<table class="matrix-rt"><tr><th>Risorsa</th>${d.tools
      .map((t) => `<th><img src="${img(t.image)}"/>${esc(t.name)}</th>`)
      .join("")}</tr>
    ${d.resources
      .map(
        (
          r,
        ) => `<tr><td class="res"><img src="${img(r.image)}"/><span><b>${esc(r.name)}</b><br>${rarity(r.rarity)} <small>${r.nfc.map(esc).join(", ")}</small></span></td>
      ${d.tools
        .map((t) => {
          const ps = r.principles[t.id] ?? [];
          return `<td>${ps.length ? ps.map((x) => rchip(r, x)).join("") : `<span class="lost">nulla: risorsa persa</span>`}</td>`;
        })
        .join("")}</tr>`,
      )
      .join("")}</table>`,
  );

  // schede risorse, una sezione per tipo (vegetali, animali, …)
  const resCard = (r: (typeof d.resources)[number]) => {
        const sp = talentIds.flatMap((id) =>
          (d.talents[id].specials ?? [])
            .filter((s) => s.resources.includes(r.id))
            .map(
              (s) =>
                `${esc(s.name)} <small>(${esc(d.talents[id].name)})</small>`,
            ),
        );
        return `<div class="card res-card" style="--c:${RARITY[r.rarity] ?? "#888"}"><img src="${img(r.image)}"/><div>
        <h2>${esc(r.name)}</h2><p>${rarity(r.rarity)} <span class="chip" style="--c:#7a6e5e">${esc(r.type)}</span> ${r.nfc.map(tag).join(" ")}</p>
        <p class="small desc">${esc(r.description)}</p>
        ${d.tools
          .map((t) => {
            const ps = r.principles[t.id] ?? [];
            return `<div class="line"><img src="${img(t.image)}"/><span class="tn">${esc(t.name)}</span>${ps.length ? ps.map((x) => rchip(r, x)).join("") : `<span class="lost">nulla</span>`}</div>`;
          })
          .join("")}
        ${sp.length ? `<p class="small"><b>Ricette speciali:</b> ${sp.join(", ")}</p>` : ""}
      </div></div>`;
  };
  for (const type of types)
    section(
      `risorse-${type}`,
      `Risorse ${plural(type)}`,
      chunks(d.resources.filter((r) => r.type === type).map(resCard), 6)
        .map((cards) => `<div class="resources">${cards.join("")}</div>`)
        .join(""),
    );

  // talenti
  for (const id of talentIds) {
    const t = d.talents[id];
    const st = stats[id];
    const ps = d.principles.map((p) => p.id);
    const cell = (a: string, b: string) => {
      const i = t.recipes.findIndex(
        (r) =>
          (r.principles[0] === a && r.principles[1] === b) ||
          (r.principles[0] === b && r.principles[1] === a),
      );
      return i < 0
        ? `<td class="stinky">maleodorante</td>`
        : `<td class="hit"><b>${i + 1}</b> ${esc(t.recipes[i].name)}</td>`;
    };
    const res = (
      o: { name: string; description: string; image?: string },
      n: string,
      how: string,
      use: string,
    ) =>
      `<tr><td class="num">${n}</td><td><img class="rimg dark" src="${img(o.image ?? t.image)}"/></td><td>${how}</td>
      <td><b>${esc(o.name)}</b><br><span class="small">${esc(o.description)}</span></td>
      <td class="small">${use}</td></tr>`;
    const how = (u?: { n: number; ex: string[] }) =>
      u
        ? `<b>${u.n} ${u.n === 1 ? "combinazione" : "combinazioni"}</b>, ad es.:<br>${u.ex.join("<br>")}`
        : "<b class='warn'>nessuna combinazione la produce</b>";
    section(
      `talento-${id}`,
      `Talento: ${t.name}`,
      `<div class="talent-head" style="--c:${t.color ?? "#a67c2d"}"><img class="dark" src="${img(t.image)}"/><div>
        <p class="big">${esc(t.description).replace(/\n/g, " ")}</p>
        <p>Preparazione base ${t.minutes} min · ${t.recipes.length} ricette · ${(t.specials ?? []).length} speciali · maleodoranti ${st.pct}% delle coppie (obiettivo ${c.stinkyTarget}%)</p>
        <p>Lo conoscono: ${
          d.players
            .filter((p) => p.talents.includes(id))
            .map((p) => esc(p.name))
            .join(", ") || "<i>nessuno</i>"
        }</p>
      </div></div>
      <h3>Matrice dei principi</h3>
      <table class="matrix" style="--c:${t.color ?? "#a67c2d"}"><tr><th></th>${ps.map((p) => `<th>${pchip(p)}</th>`).join("")}</tr>
      ${ps
        .map(
          (a, i) =>
            `<tr><th>${pchip(a)}</th>${ps.map((b, j) => (j < i ? `<td class="mirror"></td>` : cell(a, b))).join("")}</tr>`,
        )
        .join("")}</table>
      <h3 class="pb">Ricette</h3>
      <table class="recipes"><colgroup><col style="width:7mm"><col style="width:14mm"><col style="width:42mm"><col style="width:85mm"><col></colgroup><tr><th>#</th><th></th><th>Principi</th><th>Risultato</th><th>Come ottenerla (componenti da abbinare)</th></tr>
      ${t.recipes.map((r, i) => res(r, String(i + 1), r.principles.map((x) => pchip(x)).join(" + "), how(st.uses.get(r.name)))).join("")}
      ${(t.specials ?? [])
        .map((s) =>
          res(
            s,
            "★",
            s.resources
              .map((rid) => {
                const r = d.resources.find((x) => x.id === rid);
                return r
                  ? `<span class="pc"><img class="mini" src="${img(r.image)}"/>${esc(r.name)}</span>`
                  : esc(rid);
              })
              .join(" + "),
            "<b>Ricetta speciale</b>: quelle due risorse insieme, lavorate con qualunque strumento che ne ricavi principi. Ha la precedenza sulle ricette normali e dà 1 risultato.",
          ),
        )
        .join("")}</table>`,
    );
  }

  const tocHtml = toc
    .map(([id, title]) => `<li><a href="#${id}">${esc(title)}</a></li>`)
    .join("");
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
${font("Cinzel", 700)}${font("Cinzel", 500)}${[400, 600, 800].map((w) => font("Manrope", w)).join("")}
@page{size:A4 landscape;margin:11mm 12mm 13mm}
@page :first{margin:0}
*{box-sizing:border-box}
html,body{background:#fffdf8}
body{margin:0;font:9pt/1.4 Manrope,sans-serif;color:#241d2e;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3{font-family:Cinzel,serif;margin:0;color:#3a2a4a}
h1{font-size:20pt;border-bottom:1.5pt solid #b8913f;padding-bottom:2mm;margin-bottom:4mm}
h2{font-size:12pt}
h3{font-size:10.5pt;margin:4mm 0 2mm;color:#8a6a24}
section{break-before:page}
a{color:inherit}
.cover{height:210mm;width:297mm;background:radial-gradient(circle at 50% 42%,#3b2457,#120d1b 70%);color:#f3e7cf;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5mm;text-align:center}
.cover img{width:80mm;height:80mm}
.cover h1{color:#e6b85c;border:0;font-size:30pt;margin:0;padding:0}
.cover p{margin:0;color:#c9bfd6}
.cover .warn{color:#ff8a8a;font-weight:800;letter-spacing:.15em;text-transform:uppercase;font-size:9pt;border:1pt solid #ff8a8a;border-radius:99px;padding:1.5mm 5mm}
.toc{margin-top:4mm;columns:2;text-align:left;color:#e6dcef}
.toc li{margin:1mm 0}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:8mm}
ol,ul{margin:0;padding-left:5mm}li{margin-bottom:1.5mm}
table{border-collapse:collapse;width:100%}
th,td{border:.5pt solid #d8cfbf;padding:1.2mm 2mm;text-align:left;vertical-align:middle}
th{background:#efe6d4;font-weight:800;font-size:8pt;text-transform:uppercase;letter-spacing:.04em}
tr{break-inside:avoid}
small,.small{font-size:7.5pt;color:#6b6375}
.note{color:#4d4558;margin:0 0 3mm}
.nowrap{white-space:nowrap}
code{font:700 8pt ui-monospace,Menlo,monospace;background:#efe6d4;border-radius:2px;padding:0 1mm}
.chip{display:inline-block;border:.6pt solid var(--c);color:var(--c);border-radius:99px;padding:0 2mm;font-size:7pt;font-weight:800;text-transform:uppercase;letter-spacing:.06em;background:color-mix(in srgb,var(--c) 8%,white)}
.gl{display:inline-flex;width:5.2mm;height:5.2mm;border-radius:50%;background:#1d1626;align-items:center;justify-content:center;vertical-align:middle;flex:none}
.gl svg{width:3.8mm;height:3.8mm}
.pc{display:inline-flex;align-items:center;gap:1mm;margin:.4mm 1.2mm .4mm 0;font-weight:600;white-space:nowrap}
.pc small{font-weight:800}
.pc.x{outline:.35mm dashed #c98a12;outline-offset:.3mm;border-radius:2mm}
.pc.x::after{content:"✦";color:#c98a12;margin-left:.3mm}
.rule{display:flex;gap:8mm;border:.4mm solid #c98a12;background:#fff7e6;border-radius:2.5mm;padding:2.5mm 4mm;margin:0 0 2mm;font-size:9pt}
.rule ul{margin:1mm 0 0;padding-left:4mm}.rule li{margin:.5mm 0}
.rule table.kinds{margin-top:1mm;border-collapse:collapse;font-size:8.5pt;width:auto}
.rule table.kinds th,.rule table.kinds td{padding:.8mm 4mm;border-bottom:.2mm solid #e6d6b0;text-align:left}
.rule table.kinds td+td,.rule table.kinds th+th{text-align:center}
table.sources td{padding:1mm 2.5mm;font-size:8.5pt;line-height:1.35}
table.sources tr.group td{background:#f1e8d6;font-weight:700;font-size:8.5pt;letter-spacing:.03em;padding:.8mm 2.5mm}
.lost{color:#b8323f;font-weight:800;font-size:8pt}
.warn{color:#b8323f}
.shots{display:grid;grid-template-columns:1fr 1fr;gap:3mm 6mm;width:246mm;margin:0 auto}
.shots figure{margin:0;break-inside:avoid}
.shots img{width:100%;border-radius:2mm;border:.5pt solid #333;display:block}
.shots figcaption{font-size:8pt;line-height:1.3;margin-top:1mm;height:9mm}
.card{border:.6pt solid #d8cfbf;border-top:2.5pt solid var(--c);border-radius:2mm;padding:4mm;break-inside:avoid;background:#fffdf8}
.tools{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
.tool{text-align:center}.tool img{width:45mm;height:45mm}.tool h2{color:var(--c);filter:brightness(.7)}
.verb{font-style:italic;color:#6b6375}
.resources{display:grid;grid-template-columns:1fr 1fr;gap:3mm}
.resources+.resources{break-before:page}
.res-card{display:flex;gap:3mm;padding:2.5mm 3.5mm}.res-card>img{width:18mm;height:18mm;flex:none}
.res-card h2{font-size:10.5pt;margin-bottom:.6mm}.res-card p{margin:0 0 .8mm}.res-card .desc{font-size:7pt;line-height:1.3}
.res-card .gl{width:4.4mm;height:4.4mm}.res-card .gl svg{width:3.2mm;height:3.2mm}.res-card .line{font-size:7.5pt;margin:.2mm 0}
.desc{font-style:italic}
.line{display:flex;align-items:center;flex-wrap:nowrap;gap:.5mm;margin:.6mm 0;font-size:8pt}
.line img{width:5.5mm;height:5.5mm}.res-card .line img{width:4.5mm;height:4.5mm}.line .tn{width:25mm;flex:none;font-size:7.5pt;color:#6b6375}
.matrix-rt th img{width:10mm;height:10mm;vertical-align:middle;margin-right:1.5mm}
.matrix-rt td.res{display:flex;align-items:center;gap:2mm;border:0;border-bottom:.5pt solid #d8cfbf}
.matrix-rt td.res img{width:9mm;height:9mm}
.matrix-rt td{padding:.4mm 2mm}
.matrix-rt td.res span{line-height:1.15}
.talent-head{display:flex;gap:6mm;align-items:center;border-left:3pt solid var(--c);padding-left:5mm}
.talent-head img{width:32mm;height:32mm}.talent-head p{margin:0 0 1.5mm}.big{font-size:12pt;font-style:italic}
.matrix{table-layout:fixed;font-size:7.5pt}
.matrix th{text-transform:none;letter-spacing:0;font-size:7.5pt;padding:1mm}
.matrix td{height:12.5mm;padding:1mm 1.3mm;line-height:1.2}
.matrix td.hit{background:color-mix(in srgb,var(--c) 14%,white)}
.matrix td.hit b{color:var(--c);filter:brightness(.7);font-size:9pt}
.matrix td.stinky{color:#9a9180;background:#f3efe6;font-size:6.5pt;text-align:center}
.matrix td.mirror{background:repeating-linear-gradient(45deg,#faf7f0,#faf7f0 2mm,#f1ece2 2mm,#f1ece2 4mm)}
.pb{break-before:page}
.accidents .call{font-family:Cinzel,serif;font-weight:700;color:#c25a12;font-size:9.5pt}
.recipes td{font-size:8.5pt}
.recipes .num{text-align:center;font-weight:800;width:7mm}
.rimg{width:12mm;height:12mm;display:block;padding:.6mm}
/* immagini dei risultati: scontornate da sfondo scuro, le parti scure sono semitrasparenti; come nell'app vanno su fondo scuro */
.dark{background:radial-gradient(circle at 50% 45%,#3a2a4d,#141019 72%);border-radius:2.5mm;padding:1.5mm}
.mini{width:6mm;height:6mm}
.stack{display:grid;gap:3mm}
.outcome{display:flex;gap:4mm;padding:2.5mm 3mm}.outcome img{width:26mm;height:26mm;flex:none}.outcome h2{font-size:10.5pt}.outcome p{font-size:8.3pt}.outcome p{margin:0 0 1mm}
</style></head><body>
<div class="cover"><img src="${img("images/app/logo.png")}"/><h1>Laboratorio Alchemico</h1><p style="font-size:14pt">Manuale per i master</p>
<span class="warn">Riservato ai master: contiene tutte le ricette</span>
<p>Generato il ${today} dai dati in <code style="background:#2a1f3a;color:#e6dcef">public/data/</code></p>
<ol class="toc">${tocHtml}</ol></div>
${sections.join("\n")}
</body></html>`;
}

// ── Chrome via DevTools Protocol ──────────────────────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chrome() {
  if (!CHROME)
    throw new Error("Chrome non trovato: imposta CHROME=/percorso/del/browser");
  const dir = mkdtempSync(join(tmpdir(), "manuale-chrome-"));
  const proc = spawn(
    [
      CHROME,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${dir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "ignore" },
  );
  const portFile = join(dir, "DevToolsActivePort");
  for (let i = 0; i < 300 && !existsSync(portFile); i++) await sleep(100); // fino a 30 s: al primo avvio Chrome può essere lento
  if (!existsSync(portFile)) {
    proc.kill();
    rmSync(dir, { recursive: true, force: true });
    throw new Error("Chrome non si è avviato entro 30 secondi: riprova");
  }
  await sleep(200);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const targets = (await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json()) as { type: string; webSocketDebuggerUrl: string }[];
  const ws = new WebSocket(
    targets.find((t) => t.type === "page")!.webSocketDebuggerUrl,
  );
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map<
    number,
    { ok: (v: any) => void; ko: (e: Error) => void }
  >();
  const waiters = new Map<string, (() => void)[]>();
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id)!;
      pending.delete(m.id);
      m.error ? p.ko(new Error(m.error.message)) : p.ok(m.result);
    } else if (m.method) {
      (waiters.get(m.method) ?? []).forEach((f) => f());
      waiters.delete(m.method);
    }
  };
  const send = (method: string, params: object = {}): Promise<any> =>
    new Promise((ok, ko) => {
      pending.set(++id, { ok, ko });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const once = (method: string) =>
    new Promise<void>((r) =>
      waiters.set(method, [...(waiters.get(method) ?? []), r]),
    );
  await send("Page.enable");
  await send("Runtime.enable");

  const eval_ = async (expression: string) => {
    const r = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails)
      throw new Error(
        `${expression}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`,
      );
    return r.result.value;
  };
  const goto = async (url: string) => {
    const loaded = once("Page.loadEventFired");
    await send("Page.navigate", { url });
    await loaded;
  };
  return {
    send,
    eval: eval_,
    goto,
    close: () => {
      ws.close();
      proc.kill();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

// ── screenshot dell'app ───────────────────────────────────────────────────────
async function screenshots(tmp: string) {
  if (!existsSync(join(ROOT, "dist/index.html")))
    throw new Error(
      "dist/ mancante: usa `bun run manuale` (fa prima la build)",
    );
  const server: Subprocess = spawn(
    ["bunx", "vite", "preview", "--port", String(PORT), "--strictPort"],
    { cwd: ROOT, stdout: "ignore", stderr: "ignore" },
  );
  const URL = `http://localhost:${PORT}/`;
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(URL).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await sleep(150);
  }
  const b = await chrome().catch((e) => {
    server.kill(); // niente processi orfani se Chrome non parte
    throw e;
  });
  const shots: { file: string; title: string; text: string }[] = [];
  try {
    await b.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 800,
      deviceScaleFactor: 1.5,
      mobile: false,
    });
    // pagina pulita con localStorage preparato (preparazione/risultato in corso, registro)
    const fresh = async (storage: Record<string, unknown> = {}) => {
      // su un file statico della stessa origine: l'app non gira e non riscrive lo stato
      await b.goto(`${URL}data/config.json`);
      await b.eval(
        `localStorage.clear(); ${Object.entries(storage)
          .map(
            ([k, v]) =>
              `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))});`,
          )
          .join("")}`,
      );
      await b.goto(URL);
      await sleep(900);
    };
    const scan = (t: string) =>
      b.eval(
        `[...${JSON.stringify(t)}, "Enter"].forEach(key => window.dispatchEvent(new KeyboardEvent("keydown", { key })))`,
      );
    const click = async (text: string) => {
      if (
        !(await b.eval(
          `(() => { const x = [...document.querySelectorAll("button")].find(b => b.textContent.includes(${JSON.stringify(text)})); x?.click(); return !!x })()`,
        ))
      )
        throw new Error(`pulsante "${text}" non trovato`);
    };
    const shot = async (title: string, text: string) => {
      const file = join(tmp, `shot-${shots.length}.jpg`);
      const { data } = await b.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 85,
      });
      writeFileSync(file, Buffer.from(data, "base64"));
      shots.push({ file, title, text });
      process.stdout.write(".");
    };

    // scelte fatte sui dati, così gli esempi restano validi quando cambiano i JSON
    const byTalents = [...d.players].sort((a, b) => b.talents.length - a.talents.length);
    const full = byTalents[0]; // più talenti appresi: tutti i pulsanti attivi
    // meno talenti: mostra quelli bloccati, ed è il personaggio usato per il resto del giro
    const player = byTalents[byTalents.length - 1];
    const talent = player.talents[0];
    const T = d.talents[talent];
    const diff = realPairs.filter(([a, b]) => a.r.id !== b.r.id);
    const score = (items: ResultItem[]) =>
      items.reduce((s, i) => s + (i.type === "success" ? 10 * i.qty : 1), 0) +
      items.length * 2;
    const best = [...diff].sort(
      (x, y) =>
        score(outcome(talent, y).items) - score(outcome(talent, x).items),
    )[0];
    const stinkyPair = diff
      .filter((p) => outcome(talent, p).type === "stinky")
      .sort(
        (x, y) =>
          outcome(talent, y).items[0].qty - outcome(talent, x).items[0].qty,
      )[0];
    const wasted = empty.find(
      (e) => e.r.id !== best[0].r.id && e.r.id !== best[1].r.id,
    );

    await fresh();
    await shot(
      "Attesa.",
      "Schermata di riposo: il giocatore avvicina il cartellino personaggio. In basso a destra il pulsante del registro (riservato ai master).",
    );
    await scan(full.nfc);
    await sleep(1400);
    await shot(
      "Scelta del talento.",
      `${esc(full.name)} conosce ${full.talents.length === talentIds.length ? "tutti i talenti" : `${full.talents.length} talenti`}: per ognuno il tempo di preparazione del personaggio. In alto precisione e velocità.`,
    );
    if (player.id !== full.id) {
      await fresh();
      await scan(player.nfc);
      await sleep(1400);
      await shot(
        "Talenti non appresi.",
        `${esc(player.name)}: i talenti che il personaggio non ha appreso restano visibili ma grigi e bloccati, per spingere a far crescere il personaggio.`,
      );
    }
    await click(T.name);
    await sleep(1000);
    await shot(
      "Laboratorio.",
      "Due componenti da preparare: per ognuno prima lo strumento, poi la risorsa.",
    );
    if (wasted) {
      await scan(wasted.tool.nfc[0]);
      await sleep(300);
      await scan(wasted.r.nfc[0]);
      await sleep(1500);
      await shot(
        "Lavorazione.",
        `${esc(wasted.tool.name)} + ${esc(wasted.r.name)}: lo strumento lavora per ${WORK_MS / 1000} secondi.`,
      );
      await sleep(WORK_MS);
      await shot(
        "Non ne ricava nulla.",
        "Questa combinazione strumento + risorsa non dà principi: la risorsa è persa (“sprecata” nel registro) e il riquadro si riapre per riprovare.",
      );
    }
    for (const c of best) {
      await scan(c.tool.nfc[0]);
      await sleep(300);
      await scan(c.r.nfc[0]);
      await sleep(WORK_MS + 600);
    }
    await sleep(1200);
    await shot(
      "Componenti pronti.",
      "Entrambi i componenti hanno dato i loro principi: il giocatore passa all'abbinamento. Può ancora tornare indietro senza perdere nulla.",
    );
    await click("Abbina i principi");
    await sleep(900);
    const bp = bestPairing(talent, best).m;
    const pairUp = async ([i, j]: [number, number]) => {
      for (const [side, k] of [
        [0, i],
        [1, j],
      ])
        await b.eval(
          `document.querySelector('button[data-side="${side}"][data-i="${k}"]').click()`,
        );
      await sleep(400);
    };
    await pairUp(bp[0]);
    await sleep(500);
    await shot(
      "Abbinamento dei principi.",
      "Il giocatore tocca un principio a sinistra e uno a destra per unirli (qui una coppia formata). L'app non suggerisce nulla e avverte se restano principi spaiati, che andranno perduti.",
    );
    for (const pr of bp.slice(1)) await pairUp(pr);
    await click("Avvia il miscelatore");
    await sleep(2500);
    await shot(
      "Preparazione.",
      "Il tempo scorre; precisione e velocità del personaggio sono visibili. L'esito si decide solo alla fine.",
    );

    const result = (type: string, items: ResultItem[]) => ({
      "crafting-in-progress": { s: "result", talent, type, items },
    });
    const ok = outcome(talent, best);
    await fresh(result(ok.type, ok.items));
    await sleep(800);
    await shot(
      "Risultato.",
      `${esc(best[0].r.name)} + ${esc(best[1].r.name)}: ogni coppia di principi dà un oggetto, le uguali si sommano (×N). Le coppie senza ricetta darebbero composti maleodoranti, con l'avviso che lo saranno sempre.`,
    );
    if (stinkyPair) {
      const s = outcome(talent, stinkyPair);
      await fresh(result(s.type, s.items));
      await sleep(800);
      await shot(
        "Solo maleodorante.",
        "Nessuna coppia ha una ricetta: la precisione non conta, la combinazione darà sempre questo.",
      );
    }
    await fresh(
      result("failure", [
        { type: "failure", outcome: d.config.failure, qty: 1 },
      ]),
    );
    await sleep(800);
    await shot(
      "Fallimento.",
      "Tiro di precisione fallito su una miscela buona: risorse perse, ma si può ritentare con nuove copie delle stesse risorse.",
    );
    const acc = d.accidents.list[0];
    if (acc) {
      await fresh({
        "crafting-in-progress": {
          s: "result",
          talent,
          type: ok.type,
          items: ok.items,
          accident: acc,
        },
      });
      await sleep(1200);
      await shot(
        "Incidente di laboratorio.",
        `Ogni ${d.accidents.minBrews}–${d.accidents.maxBrews} preparazioni (a caso) compare prima dei risultati; con “Vedi risultati” si passa al risultato normale.`,
      );
    }

    // registro con qualche voce d'esempio
    const now = Date.now();
    const entry = (
      i: number,
      p: Player,
      t: string,
      pr: [Comp, Comp],
      o: string,
      res: string | null,
    ) => ({
      date: new Date(now - (6 - i) * 37 * 60000).toISOString(),
      player: { id: p.id, name: p.name },
      talent: t,
      resources: pr.map((c) => ({
        id: c.r.id,
        name: c.r.name,
        tag: c.r.nfc[0],
        tool: c.tool.id,
        principles: c.ps,
      })),
      precision: p.precision,
      speed: p.speed,
      durationSeconds: o === "cancelled" ? 95 : brewingSeconds(d, p, t),
      outcome: o,
      result: res,
      pairs: bestPairing(t, pr).m.map(([x, y]) => [pr[0].ps[x], pr[1].ps[y]]),
    });
    const ex = (t: string, p: [Comp, Comp]) => {
      const r = outcome(t, p);
      return [
        r.type,
        r.items
          .map((i) =>
            i.qty > 1 ? `${i.outcome.name} ×${i.qty}` : i.outcome.name,
          )
          .join(" + "),
      ] as const;
    };
    const log = d.players.flatMap((p, i) => {
      const t = p.talents[0];
      const pr = diff[(i * 7) % diff.length];
      const [o, r] = ex(t, pr);
      const acc = d.accidents.list[i % Math.max(d.accidents.list.length, 1)];
      return [
        {
          ...entry(i * 2, p, t, pr, o, r),
          ...(i === 1 &&
            acc && {
              accident: { id: acc.id, title: acc.title, call: acc.call },
            }),
        },
        entry(i * 2 + 1, p, t, best, i ? "failure" : "cancelled", null),
      ];
    });
    await fresh({ "crafting-log": log });
    await click("Registro");
    await sleep(500);
    await b.eval(
      `(() => { const i = document.querySelector("input[type=password]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(d.config.logPassword)}); i.dispatchEvent(new Event("input", { bubbles: true })); })()`,
    );
    await sleep(200);
    await click("Apri");
    await sleep(1000);
    await shot(
      "Registro.",
      `Pulsante “Registro” nella schermata di attesa, parola d'accesso ${tag(d.config.logPassword)}. Ogni preparazione con esito; si può scaricare come file. (Voci d'esempio.)`,
    );
  } finally {
    b.close();
    server.kill();
  }
  return shots;
}

// ── main ─────────────────────────────────────────────────────────────────────
const tmp = mkdtempSync(join(tmpdir(), "manuale-"));
try {
  process.stdout.write("Screenshot dell'app ");
  const shots = await screenshots(tmp);
  console.log(` ${shots.length}`);
  const page = join(tmp, "manuale.html");
  writeFileSync(page, html(shots));
  const b = await chrome();
  try {
    await b.goto(pathToFileURL(page).href);
    await b.eval(
      "document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))))",
    );
    const { data } = await b.send("Page.printToPDF", {
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="font:7px sans-serif;color:#8a8172;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>Laboratorio Alchemico · manuale master · riservato</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    });
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(OUT, Buffer.from(data, "base64"));
  } finally {
    b.close();
  }
  console.log(`PDF: ${OUT}`);
} finally {
  if (!process.env.KEEP) rmSync(tmp, { recursive: true, force: true });
  else console.log(`file temporanei: ${tmp}`);
}
