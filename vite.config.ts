import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync, readFileSync } from "fs";
import { join, relative } from "path";
import pkg from "./package.json";

// Ogni build ha un identificativo unico (versione + orario): usato come nome
// della cache offline, così il tablet aggiorna sempre tutti i file insieme.
const BUILD = `alchimia-${pkg.version}-${Date.now()}`;

// Scrive dist/precache.json con tutti i file della build (JS, CSS, font,
// dati, immagini) e dist/sw.js con il nome di cache di questa build: il
// service worker mette in cache tutto già all'installazione, così l'app
// funziona offline subito dopo il primo avvio online.
const offline = (): Plugin => ({
  name: "offline",
  apply: "build",
  generateBundle(_, bundle) {
    const pub = join(__dirname, "public");
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? walk(join(d, e.name)) : [relative(pub, join(d, e.name))]
      );
    const files = [...Object.keys(bundle), ...walk(pub)]
      .map(f => f.split("\\").join("/"))
      .filter(f => !/(^|\/)\.|\.map$|\.woff$/.test(f));
    this.emitFile({ type: "asset", fileName: "precache.json", source: JSON.stringify(files) });
    const sw = readFileSync(join(__dirname, "src/sw.js"), "utf8").replace("__CACHE__", BUILD);
    this.emitFile({ type: "asset", fileName: "sw.js", source: sw });
  },
});

// base relativa: la build funziona da qualunque cartella/sottopercorso
// (anche https://<utente>.github.io/app-crafting/).
export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), offline()],
});
