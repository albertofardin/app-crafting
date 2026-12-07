// Manuale per i master (PDF A4 orizzontale): regole, parametri, incidenti,
// matrice risorse × strumenti e tutte le ricette. Spoiler totale: NON è per i giocatori.
//
//   bun run manuale            (genera "manuale/Manuale Alchimia.pdf")
//
// Va rilanciato dopo ogni modifica ai JSON in public/data/. Serve Google Chrome
// (o Chromium) per stampare il PDF: percorso di default per macOS, altrimenti
// variabile CHROME=/percorso.
import { spawn } from "bun";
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
  extractable,
  findRecipe,
  formatMinutes,
  speedLabel,
  yieldLabel,
  type Data,
  type Resource,
  type Tool,
} from "../src/lib/data";

const ROOT = join(import.meta.dir, "..");
const PUBLIC = join(ROOT, "public");
const OUT_DIR = join(ROOT, "manuale");
const OUT = join(OUT_DIR, "Manuale Alchimia.pdf");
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
const principle = (id: string) =>
  d.principles.find((p) => p.id === id) ?? { id, name: id, color: "#9d94ab", type: "" };
const lvls = Object.keys(d.config.yield).sort();

// lavorazioni possibili: risorsa + strumento che dà almeno un principio
type Comp = { r: Resource; tool: Tool; ps: string[] };
const comps: Comp[] = d.resources
  .flatMap((r) => d.tools.map((t) => ({ r, tool: t, ps: extractable(r, t.id) })))
  .filter((c) => c.ps.length);
// % di terzetti maleodoranti pescando principi a caso (stessa logica di check-data)
const stats = Object.fromEntries(
  talentIds.map((id) => {
    const t = d.talents[id];
    const all = comps.flatMap((c) => c.ps);
    const freq = new Map<string, number>();
    for (const p of all) freq.set(p, (freq.get(p) ?? 0) + 1 / all.length);
    let hit = 0;
    for (const [a, pa] of freq)
      for (const [b, pb] of freq)
        for (const [x, px] of freq) if (findRecipe(t, [a, b, x])) hit += pa * pb * px;
    return [id, { pct: Math.round(100 - hit * 100) }];
  }),
);

// ── HTML ────────────────────────────────────────────────────────────────────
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
// ogni principio si ricava da un solo tipo di risorsa; le leggendarie danno un principio
// speciale (✦): dell'altro tipo, oppure il principio unico del proprio tipo
const plural = (type: string) => type.replace(/e$/, "i");
const types = [...new Set(d.resources.map((r) => r.type))];
const crosses = (r: { type: string }, id: string) => {
  const t = principle(id).type;
  return !!t && t !== r.type;
};
const isUnique = (id: string) => !!(principle(id) as { unique?: boolean }).unique;
const rchip = (r: { type: string }, id: string) =>
  crosses(r, id) || isUnique(id) ? pchip(id, undefined, "x") : pchip(id);
const RARITY: Record<string, string> = {
  comune: "#8a8172",
  "non comune": "#2f9e5f",
  rara: "#2a7bd4",
  leggendaria: "#c98a12",
};
const rarity = (r: string) =>
  `<span class="chip" style="--c:${RARITY[r] ?? "#888"}">${esc(r)}</span>`;
const tag = (s: string) => `<code>${esc(s)}</code>`;
const levels = (o: Record<string, unknown>) => Object.keys(o).sort();
const RARITY_PLURAL: Record<string, string> = { comune: "comuni", "non comune": "non comuni", rara: "rare", leggendaria: "leggendarie" };
const raritiesText = (rs: string[]) =>
  rs.length >= Object.keys(RARITY_PLURAL).length
    ? "tutte le risorse"
    : rs.length === 1
      ? `solo le ${RARITY_PLURAL[rs[0]]}`
      : `fino alle ${RARITY_PLURAL[rs[rs.length - 1]]}`;

function html() {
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
  const an = c.analysis;
  const pct = (o: Record<string, number>) =>
    levels(o)
      .map((l) => `livello ${l} ${o[l]}%`)
      .join(", ");
  // esiti fissi (stanno nella pagina delle regole)
  const outcomes = [
    [
      "Maleodorante",
      c.stinky,
      "Terzetto di principi senza ricetta nel talento scelto. Non dipende dai livelli: <b>quel terzetto darà sempre e solo questo</b>. È un oggetto vero, da consegnare al giocatore. Per ottenere altro bisogna cambiare principi, cioè risorse o strumenti.",
    ],
    [
      "In cenere",
      c.failure,
      `Il terzetto era una ricetta, ma il tiro di controllo è fallito (rischio: ${pct(c.failChance)}). <b>Va perso solo quel terzetto</b>, gli altri della stessa miscela non ne risentono. La combinazione è giusta: con gli stessi principi si può ritentare.`,
    ],
  ].map(
    ([
      title,
      o,
      text,
    ]) => `<div class="card outcome"><img class="dark" src="${img((o as { image: string }).image)}"/><div>
        <h2>${title}</h2><p><b>${esc((o as { name: string }).name)}</b></p><p>${text}</p></div></div>`,
  );

  // regole
  section(
    "regole",
    "Come funziona",
    `<div class="cols">
      <div>
        <h3>Il percorso del giocatore</h3>
        <ol>
          <li>Avvicina il proprio <b>cartellino personaggio</b> al lettore: compare la <b>scheda</b> con i livelli (precisione, velocità, controllo, analisi, da 1 a 3) e gli <b>strumenti</b> che sa usare.</li>
          <li>Sceglie <b>${esc(an.name)}</b> (vedi sotto) oppure un <b>talento</b> tra quelli appresi; gli altri compaiono bloccati, per spingere a far crescere il personaggio.</li>
          <li>Prepara da 1 a <b>${c.maxComponents} componenti</b>: per ognuno scansiona uno <b>strumento</b> (solo quelli che sa usare) e poi una <b>risorsa</b>. Dopo ${WORK_MS / 1000} secondi compaiono i <b>principi</b> estratti: tanti principi diversi quanti ne dà la rarità (comune ${c.principlesPerRarity.comune}, non comune ${c.principlesPerRarity["non comune"]}, rara ${c.principlesPerRarity.rara}, leggendaria ${c.principlesPerRarity.leggendaria}), ognuno in <b>più copie secondo la precisione</b>. ${types.map((t) => `Le ${esc(plural(t))} danno ${d.principles.filter((p) => p.type === t && !p.unique).map((p) => esc(p.name)).join(", ")}`).join("; ")}. Le <b>leggendarie</b> danno anche un principio speciale: uno dell'altro tipo, oppure (con un solo strumento) il <b>principio unico</b> del loro tipo (${d.principles.filter((p) => p.unique).map((p) => esc(p.name)).join(", ")}), che serve per le ricette uniche.</li>
          <li>Se lo strumento <b>non ricava nulla</b> la risorsa è persa (nel registro: “sprecata”) e il riquadro si riapre per riprovare.</li>
          <li>Con almeno 3 principi nella scorta: <b>Componi i terzetti</b>. Il giocatore tocca tre principi qualsiasi per formare un terzetto, e ne forma quanti vuole. <b>Nessun suggerimento</b>: l'app non dice quali terzetti sono ricette, e avverte se restano principi inutilizzati (andranno perduti). Fino a qui si può tornare indietro senza perdere le risorse lavorate.</li>
          <li><b>Avvia il miscelatore</b>: parte il tempo di preparazione; si vedono solo i principi, non le risorse. L'esito si scopre alla fine.</li>
        </ol>
        <h3>Maleodorante e cenere</h3>${outcomes[0]}
      </div>
      <div>
        <h3>L'esito</h3>
        <ul>
          <li>Ogni terzetto è una <b>ricetta del talento scelto</b> (l'ordine non conta, i doppioni sì) oppure un <b>composto maleodorante</b>. Risultati uguali si sommano (×2, ×3): una miscela può dare più oggetti insieme.</li>
          <li>Per ogni terzetto giusto si tira il <b>controllo</b>: se fallisce quel terzetto va <b>in cenere</b>, gli altri riescono.</li>
          <li>La <b>precisione</b> decide quante copie di ogni principio escono da una lavorazione (${levels(c.yield).map((l) => `livello ${l}: ${yieldLabel(c.yield[l])}`).join("; ")}): più copie, meno risorse per una ricetta.</li>
          <li>La <b>velocità</b> accorcia la preparazione; ogni terzetto oltre il primo aggiunge il ${Math.round(c.extraMixFactor * 100)}% del tempo base.</li>
        </ul>
        <h3>${esc(an.name)}</h3>
        <ul>
          <li>Il giocatore avvicina solo la risorsa (non si consuma). Dopo il tempo dell'esame vede, per ogni strumento che sa usare, <b>quali principi</b> se ne ricavano (non quante copie); gli strumenti che non conosce restano bloccati.</li>
          <li>Il livello di analisi decide quanto dura e quali risorse può esaminare: ${levels(an.levels).map((l) => `livello ${l} ${an.levels[l].seconds} s, ${raritiesText(an.levels[l].rarities)}`).join("; ")}. Con analisi 0 il pulsante è bloccato.</li>
        </ul>
        <h3>Per i master</h3>
        <ul>
          <li>Il tablet torna da solo all'attesa dopo ${c.idleSeconds} secondi di inattività (non durante la preparazione); una preparazione in corso sopravvive al ricaricamento della pagina.</li>
          <li>Il <b>registro</b> (pulsante in basso a destra nella schermata di attesa, password ${tag(c.logPassword)}) elenca preparazioni ed esami: data, giocatore, talento, risorse con il loro cartellino, terzetti, esito.</li>
          <li>I dati stanno in <code>public/data/*.json</code>; dopo averli modificati: <code>bun run check-data</code>, poi <code>bun run manuale</code> per rigenerare questo documento.</li>
        </ul>
        <div style="margin-top:3mm">${outcomes[1]}</div>
      </div>
    </div>`,
    "dense",
  );

  // parametri e giocatori
  const speeds = levels(c.speedFactor);
  section(
    "parametri",
    "Parametri",
    `<div class="cols3">
      <div>
        <h3>Precisione</h3>
        <table><tr><th>Livello</th><th>Copie per principio</th></tr>
        ${lvls.map((l) => `<tr><td>${l}</td><td>${yieldLabel(c.yield[l])}</td></tr>`).join("")}</table>
        <h3>Controllo</h3>
        <table><tr><th>Livello</th><th>Terzetti in cenere</th></tr>
        ${levels(c.failChance)
          .map((l) => `<tr><td>${l}</td><td>${c.failChance[l] ? `${c.failChance[l]}%` : "mai"}</td></tr>`)
          .join("")}</table>
      </div>
      <div>
        <h3>${esc(an.name)}: livello di analisi</h3>
        <table><tr><th>Livello</th><th>Durata</th><th>Risorse esaminabili</th></tr>
        ${levels(an.levels)
          .map((l) => `<tr><td>${l}</td><td>${an.levels[l].seconds} s</td><td>${raritiesText(an.levels[l].rarities)}</td></tr>`)
          .join("")}</table>
        <p class="note small" style="margin-top:2mm">Livello 0: non sa esaminare.</p>
      </div>
      <div>
        <h3>Velocità: un terzetto</h3>
        <table><tr><th>Livello</th>${talentIds.map((id) => `<th>${esc(d.talents[id].name)}</th>`).join("")}</tr>
        ${speeds
          .map(
            (l) =>
              `<tr><td>${l} <small>(${speedLabel(c.speedFactor[l])})</small></td>${talentIds
                .map((id) => `<td>${formatMinutes(Math.round(d.talents[id].minutes * 60 * c.speedFactor[l]))}</td>`)
                .join("")}</tr>`,
          )
          .join("")}</table>
        <p class="note small" style="margin-top:2mm">Ogni terzetto in più: +${Math.round(c.extraMixFactor * 100)}% del tempo (es. 3 terzetti = ×${1 + 2 * c.extraMixFactor}).</p>
      </div>
    </div>
    <h3>Rarità delle risorse</h3>
    <table class="rarities"><tr><th>Rarità</th><th>Principi diversi</th><th>Esaminabile da analisi</th><th>Risorse</th></tr>
    ${Object.entries(c.principlesPerRarity)
      .map(([k, v]) => {
        const lv = levels(an.levels).find((l) => an.levels[l].rarities.includes(k as never));
        const rs = d.resources.filter((r) => r.rarity === k).map((r) => esc(r.name));
        return `<tr><td>${rarity(k)}</td><td>${v}${k === "leggendaria" ? " <small>(uno speciale ✦)</small>" : ""}</td><td>${lv ? `livello ${lv}` : "—"}</td><td>${rs.join(", ") || "<i>nessuna</i>"}</td></tr>`;
      })
      .join("")}</table>
    <p class="note" style="margin-top:3mm">Massimo ${c.maxComponents} componenti per preparazione. Terzetti maleodoranti pescando principi a caso: ${talentIds.map((id) => `${esc(d.talents[id].name)} ${stats[id].pct}%`).join(", ")}.</p>
`,
  );

  // principi: tipi di ricetta in base al tipo dei tre principi
  const kindOf = (ps: string[]) =>
    ps
      .map((p) => principle(p).type)
      .sort()
      .join("+");
  const kindLabel = (key: string) => {
    const ts = key.split("+");
    const n = (t: string) => ts.filter((x) => x === t).length;
    return new Set(ts).size === 1
      ? `solo ${plural(ts[0])}`
      : types
          .filter((t) => n(t))
          .map((t) => `${n(t)} ${n(t) > 1 ? plural(t) : t}`)
          .join(" + ");
  };
  const kinds = [...new Set(talentIds.flatMap((id) => d.talents[id].recipes.map((r) => kindOf(r.principles))))].sort();
  section(
    "principi",
    "Principi e risorse",
    `<div class="rule"><div><b>Regola dei principi</b><ul>${types
      .map(
        (t) =>
          `<li>dalle risorse <b>${plural(t)}</b>: ${d.principles
            .filter((p) => p.type === t && !p.unique)
            .map((p) => pchip(p.id))
            .join("")}</li>`,
      )
      .join("")}<li>le <b>leggendarie</b>: 3 principi, di cui uno <b>speciale</b> <span class="pc x"></span> (dell'altro tipo, o l'unico del proprio)</li><li><b>principi unici</b>: ${types.map((t) => `${d.principles.filter((p) => p.type === t && p.unique).map((p) => pchip(p.id)).join("")} <small>(${plural(t)})</small>`).join(" ")}, solo dalle leggendarie e con un solo strumento: servono per le ricette uniche</li></ul></div>
      <div><b>Quindi il tipo di ricetta dice quali risorse servono</b>
      <table class="kinds"><tr><th>Principi della ricetta</th>${talentIds.map((id) => `<th>${esc(d.talents[id].name)}</th>`).join("")}</tr>
      ${kinds
        .map(
          (k) =>
            `<tr><td>${esc(kindLabel(k))}</td>${talentIds.map((id) => `<td>${d.talents[id].recipes.filter((r) => kindOf(r.principles) === k).length}</td>`).join("")}</tr>`,
        )
        .join("")}</table></div></div>
    <h3>Matrice risorse × strumenti <small style="font-family:Manrope;text-transform:none">· principi che ogni strumento ricava da ogni risorsa; ✦ principio speciale delle leggendarie</small></h3>
    <table class="matrix-rt"><tr><th>Risorsa</th>${d.tools
      .map((t) => `<th><img src="${img(t.image)}"/>${esc(t.name)}</th>`)
      .join("")}</tr>
    ${d.resources
      .map(
        (
          r,
        ) => `<tr><td class="res"><img src="${img(r.image)}"/><span><b>${esc(r.name)}</b> ${rarity(r.rarity)} <span class="chip" style="--c:${r.type === types[0] ? "#3f8a3a" : "#9a5a2a"}">${esc(r.type)}</span></span></td>
      ${d.tools
        .map((t) => {
          const ps = r.principles[t.id] ?? [];
          return `<td>${ps.length ? ps.map((x) => rchip(r, x)).join("") : `<span class="lost">nulla: risorsa persa</span>`}</td>`;
        })
        .join("")}</tr>`,
      )
      .join("")}</table>`,
  );

  // ricette: un capitolo (una pagina) per talento
  for (const id of talentIds) {
    const t = d.talents[id];
    const who = d.players.filter((p) => p.talents.includes(id)).map((p) => esc(p.name));
    section(
      `talento-${id}`,
      `Talento: ${t.name}`,
      `<div class="talent-head" style="--c:${t.color ?? "#a67c2d"}"><img class="dark" src="${img(t.image)}"/><div>
        <p class="big">${esc(t.description).replace(/\n/g, " ")}</p>
        <p>Un terzetto: ${levels(c.speedFactor)
          .map((l) => `${formatMinutes(Math.round(t.minutes * 60 * c.speedFactor[l]))} <small>(velocità ${l})</small>`)
          .join(" · ")} · +${Math.round(c.extraMixFactor * 100)}% per ogni terzetto in più</p>
        <p class="small">${t.recipes.length} ricette · l'ordine dei principi non conta, i doppioni sì · lo conoscono: ${who.join(", ") || "<i>nessuno</i>"}</p>
      </div></div>
      <table class="recipes"><colgroup><col style="width:8mm"><col style="width:12mm"><col style="width:70mm"><col style="width:62mm"><col></colgroup><tr><th>#</th><th></th><th>Principi</th><th>Risultato</th><th>Effetto</th></tr>
      ${t.recipes
        .map((r, i) => {
          const uniq = r.principles.some(isUnique);
          return `<tr${uniq ? ' class="uniq"' : ""}><td class="num">${i + 1}</td><td><img class="rimg dark" src="${img(r.image ?? t.image)}"/></td><td class="nowrap">${r.principles.map((x) => pchip(x, undefined, isUnique(x) ? "x" : "")).join("+ ")}</td><td><b>${esc(r.name)}</b>${uniq ? `<br><span class="tag-u">✦ ricetta unica</span>` : ""}</td><td>${esc(r.description.replace(/^Ricetta unica\.\s*/, ""))}</td></tr>`;
        })
        .join("")}</table>`,
    );
  }

  // incidenti
  const A = d.accidents;
  section(
    "incidenti",
    "Incidenti di laboratorio",
    `<div class="cols">
      <div>
        <h3>Come funzionano</h3>
        <ul>
          <li>Ogni personaggio ha un <b>contatore</b> delle preparazioni portate a termine (qualunque esito; non quelle annullate né gli esami).</li>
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
    ${A.list.map((x) => `<tr><td><b>${esc(x.title)}</b></td><td>${esc(x.text)}</td><td class="call">${esc(x.call)}</td></tr>`).join("")}</table>`,
  );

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
.cover .author{font-size:11pt;color:#f3e7cf;line-height:1.5}.cover .author small{font-size:8.5pt;color:#c9bfd6}.cover a{color:#e6b85c;text-decoration:none}

.cover .warn{color:#ff8a8a;font-weight:800;letter-spacing:.15em;text-transform:uppercase;font-size:9pt;border:1pt solid #ff8a8a;border-radius:99px;padding:1.5mm 5mm}
.toc{margin-top:4mm;columns:2;column-gap:12mm;text-align:left;color:#e6dcef}
.toc li{margin:1mm 0;white-space:nowrap}
.dense{font-size:8.4pt}.dense li{margin-bottom:1mm}.dense h3{margin:3mm 0 1.5mm}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:8mm}
.cols3{display:grid;grid-template-columns:1fr 1.2fr 1.3fr;gap:7mm}
img.ti{width:6.5mm;height:6.5mm;vertical-align:middle}img.ti.off{opacity:.18;filter:grayscale(1)}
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
.rule table.kinds th,.rule table.kinds td{white-space:nowrap}
.rule table.kinds td+td,.rule table.kinds th+th{text-align:center}
table.sources td{padding:1mm 2.5mm;font-size:8.5pt;line-height:1.35}
table.sources tr.group td{background:#f1e8d6;font-weight:700;font-size:8.5pt;letter-spacing:.03em;padding:.8mm 2.5mm}
.lost{color:#b8323f;font-weight:800;font-size:8pt}
.warn{color:#b8323f}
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
.matrix-rt th img{width:7mm;height:7mm;vertical-align:middle;margin-right:1.5mm}
.matrix-rt td.res{white-space:nowrap}.matrix-rt td.res img{vertical-align:middle;margin-right:1.5mm}.matrix-rt td{font-size:8.2pt}.matrix-rt .chip{font-size:6.3pt}
.matrix-rt td.res img{width:6.5mm;height:6.5mm}.matrix-rt th{padding:.6mm 2mm}
.matrix-rt td{padding:.3mm 1.5mm}
.matrix-rt td.res span{line-height:1.15}
.talent-head{display:flex;gap:6mm;align-items:center;border-left:3pt solid var(--c);padding-left:5mm}
.talent-head img{width:22mm;height:22mm}.talent-head p{margin:0 0 1.5mm}.big{font-size:12pt;font-style:italic}
.matrix{table-layout:fixed;font-size:7.5pt}
.matrix th{text-transform:none;letter-spacing:0;font-size:7.5pt;padding:1mm}
.matrix td{height:12.5mm;padding:1mm 1.3mm;line-height:1.2}
.matrix td.hit{background:color-mix(in srgb,var(--c) 14%,white)}
.matrix td.hit b{color:var(--c);filter:brightness(.7);font-size:9pt}
.matrix td.stinky{color:#9a9180;background:#f3efe6;font-size:6.5pt;text-align:center}
.matrix td.mirror{background:repeating-linear-gradient(45deg,#faf7f0,#faf7f0 2mm,#f1ece2 2mm,#f1ece2 4mm)}
.pb{break-before:page}
.accidents .call{font-family:Cinzel,serif;font-weight:700;color:#c25a12;font-size:9.5pt}
.recipes{margin-top:4mm}.recipes td{font-size:8.6pt;padding:.7mm 2mm;line-height:1.3}.recipes tr.uniq td{background:#fff3d6}.tag-u{font-size:6.8pt;font-weight:800;color:#c98a12;letter-spacing:.05em;text-transform:uppercase}.recipes td.small{font-size:7.3pt}.recipes .pc{margin-right:.6mm}
.recipes .num{text-align:center;font-weight:800;width:7mm}
.rimg{width:8.5mm;height:8.5mm;display:block;padding:.6mm}
/* immagini dei risultati: scontornate da sfondo scuro, le parti scure sono semitrasparenti; come nell'app vanno su fondo scuro */
.dark{background:radial-gradient(circle at 50% 45%,#3a2a4d,#141019 72%);border-radius:2.5mm;padding:1.5mm}
.mini{width:6mm;height:6mm}
.stack{display:grid;gap:3mm}
.outcome{display:flex;gap:4mm;padding:2.5mm 3mm}.outcome img{width:26mm;height:26mm;flex:none}.outcome h2{font-size:10.5pt}.outcome p{font-size:8.3pt}.outcome p{margin:0 0 1mm}
</style></head><body>
<div class="cover"><img src="${img("images/app/logo.png")}"/><h1>Laboratorio Alchemico</h1><p style="font-size:14pt">Manuale per i master</p>
<span class="warn">Riservato ai master: contiene tutte le ricette</span>
<p class="author">Ideato e sviluppato da <b>Alberto Fardin</b><br><small>Senior Software Engineer &amp; Creative Director · <a href="https://www.albertofardin.it/">www.albertofardin.it</a></small></p>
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

// ── main ─────────────────────────────────────────────────────────────────────
const tmp = mkdtempSync(join(tmpdir(), "manuale-"));
try {
  const page = join(tmp, "manuale.html");
  writeFileSync(page, html());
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
