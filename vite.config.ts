import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readdirSync } from "fs";
import { join, relative } from "path";

// Scrive dist/precache.json con tutti i file della build (JS, CSS, font,
// dati, immagini): il service worker li mette in cache già all'installazione,
// così l'app funziona offline subito dopo il primo avvio online.
const precache = (): Plugin => ({
  name: "precache",
  apply: "build",
  generateBundle(_, bundle) {
    const pub = join(__dirname, "public");
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? walk(join(d, e.name)) : [relative(pub, join(d, e.name))]
      );
    const files = [...Object.keys(bundle), ...walk(pub)]
      .map(f => f.split("\\").join("/"))
      .filter(f => !/(^|\/)\.|^sw\.js$|\.map$|\.woff$/.test(f));
    this.emitFile({ type: "asset", fileName: "precache.json", source: JSON.stringify(files) });
  },
});

// base relativa: la build funziona da qualunque cartella/sottopercorso.
export default defineConfig({ base: "./", plugins: [react(), precache()] });
