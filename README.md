# Laboratorio Alchemico

Webapp offline per tablet orizzontale + lettore NFC: il giocatore scansiona il proprio cartellino, sceglie un'arte (pozioni / unguenti / elisir), scansiona 2 risorse e attende la preparazione.

```bash
bun install
bun dev            # sviluppo (http://localhost:5173)
bun run build      # build statica in dist/
bun run preview    # serve dist/ (offline attivo solo in build)
bun run check-data # controlla i JSON dopo averli modificati
```

## Dati (modificabili a mano, anche dentro `dist/data/` dopo la build)

| File | Contenuto |
|---|---|
| `public/data/giocatori.json` | `nfc` (UID del cartellino), `miscelatore` (1-3: probabilità di riuscita), `maniVeloci` (1-3: tempo di preparazione), `azioni`: lista delle arti abilitate, es. `["pozioni", "elisir"]` |
| `public/data/risorse.json` | 12 risorse: `nfc` è una lista (più copie fisiche dello stesso cartellino), `rarita`: comune / non comune / rara / leggendaria |
| `public/data/ricette.json` | per ogni arte: nome, immagine di default, `colore` (accento dell'app mentre si pratica quell'arte, es. `"#ff4d6d"`) e `ricette` (coppie di id risorsa, ordine indifferente; la stessa risorsa due volte è ammessa). Coppia assente → composto maleodorante |
| `public/data/config.json` | `tempiManiVeloci` in secondi (lv1 900 = 15 min, lv2 600, lv3 300; uguale per tutte le arti), `probabilitaMiscelatore` (70 / 85 / 100 %), inattività prima del ritorno all'attesa, testi di maleodorante e fallimento, `passwordRegistro` |

Immagini in `public/images/`: PNG quadrati con sfondo trasparente, consigliati 512×512. Per sostituirne una basta sovrascrivere il file con lo stesso nome; con un nome diverso va aggiornato il percorso nel JSON. `images/app/` contiene l'icona dell'app installata (192 e 512 px, sfondo pieno). Una nuova arte (es. fabbro) = nuova chiave in `ricette.json` + abilitarla nei giocatori.

## Stile

I colori di base sono in `src/index.css` (`:root`); il colore d'accento cambia con l'arte scelta (`colore` in `ricette.json`), oro nelle schermate di attesa e benvenuto. I colori delle rarità sono in `src/components/ResourceCard.tsx`. Font: Cinzel per i titoli, Manrope per i testi.

## NFC

- **Lettore USB/Bluetooth in modalità tastiera** (il caso più comune): scrive l'UID e preme Invio. Per provare senza lettore digita `PG-001` + Invio.
- **Web NFC** (Chrome Android con NFC integrato): si attiva al primo tocco sullo schermo.

Gli UID vengono confrontati ignorando maiuscole, spazi e `:`. Per scoprire l'UID di un cartellino apri un editor di testo e passalo sul lettore.

## Offline

1. Con il tablet **online**, apri il sito pubblicato (`https://albertofardin.github.io/app-crafting/`) in Chrome.
2. Aspetta qualche secondo: al primo avvio il service worker scarica tutti i file della build (elenco in `dist/precache.json`).
3. Menu ⋮ → **Aggiungi a schermata Home / Installa app**: si apre a schermo intero e in orizzontale.
4. Da qui in poi funziona **senza rete**: puoi scollegare il Wi-Fi.

Per verificare: metti il tablet in modalità aereo, chiudi l'app e riaprila dall'icona.

**Aggiornamenti** (codice, dati, immagini): basta riaprire l'app con la rete attiva. I JSON in `data/` vengono riletti subito; il resto della nuova versione viene scaricato in background tutto insieme e compare alla riapertura successiva. Il numero di versione (`version` in `package.json`) è scritto in piccolo in alto a destra nella schermata di benvenuto.

Se il tablet si ricarica o si spegne durante una preparazione, alla riapertura la barra riprende dal punto giusto (o mostra subito il risultato se il tempo è già scaduto).

## Pubblicazione (GitHub Pages)

A ogni push su `main` il workflow `.github/workflows/pages.yml` controlla i dati (`check-data`), fa la build e pubblica `dist/` su GitHub Pages. Se i JSON hanno errori la pubblicazione si ferma e il sito resta alla versione precedente.

Da fare una volta sola: su GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Registro

Ogni preparazione (riuscita, maleodorante, fallita, annullata) viene salvata nel browser del tablet (localStorage) con data e ora, giocatore, arte, risorse con il loro UID, livelli di miscelatore e mani veloci, durata, esito e risultato.

Il pulsante **Registro** in basso a destra nella schermata di attesa chiede la password (`passwordRegistro` in `config.json`, per ora `admin`) e apre la consultazione:

- filtri per esito e per giocatore, voci dalla più recente;
- **Scarica JSON**: scarica `crafting-log-<data>.json`;
- **Azzera registro**: dopo la conferma scarica una copia e poi cancella tutte le voci.

Durante la consultazione i cartellini vengono ignorati; dopo 2 minuti di inattività si torna all'attesa.

> La password tiene lontani i giocatori, ma non è una vera protezione: `config.json` si può leggere dal browser. Il registro va scaricato ogni tanto, perché cancellare i dati del browser lo perde.
