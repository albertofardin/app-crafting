// Offline: i dati (data/*.json) arrivano dalla rete se risponde entro 3 s,
// altrimenti dalla cache; tutto il resto (app, font, immagini) dalla cache, aggiornata in
// background. All'installazione mette in cache tutti i file elencati in
// precache.json (generato dalla build): basta un solo avvio online.
// Il nome della cache cambia a ogni build (lo scrive vite.config.ts): così il
// browser vede un service worker nuovo, scarica tutta la nuova versione in una
// cache nuova e solo dopo cancella la vecchia. Mai metà vecchia e metà nuova.
const CACHE = "__CACHE__";

self.addEventListener("install", e => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      await c.addAll(["./", "index.html"]);
      try {
        const files = await (await fetch("precache.json", { cache: "no-cache" })).json();
        await c.addAll(files);
      } catch (err) {
        // senza elenco (es. file rimosso) la cache si riempie comunque durante l'uso
        console.warn("Precache incompleta", err);
      }
    })()
  );
  self.skipWaiting();
});

// elimina le cache delle versioni precedenti
self.addEventListener("activate", e =>
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  const fromNet = fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  });
  const isData = new URL(req.url).pathname.includes("/data/");
  // Wi-Fi senza internet: la rete non risponde e non fallisce. Dopo 3 s si usa
  // la copia offline (se non c'è ancora, si aspetta comunque la rete).
  const slow = new Promise((_, ko) => setTimeout(ko, 3000));
  e.respondWith(
    isData
      ? Promise.race([fromNet, slow]).catch(() =>
          caches.match(req, { ignoreSearch: true }).then(hit => hit ?? fromNet)
        )
      : caches
          .match(req, { ignoreSearch: true })
          .then(hit => (hit ? (fromNet.catch(() => {}), hit) : fromNet))
          .catch(() => caches.match("index.html"))
  );
});
