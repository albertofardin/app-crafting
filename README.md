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
| `public/data/players.json` | `nfc` (UID del cartellino), `precision` (1-3: probabilità di riuscita), `speed` (1-3: riduce i tempi), `talents`: talenti appresi, es. `["potions", "elixirs"]` (gli altri compaiono bloccati) |
| `public/data/resources.json` | 12 risorse: `nfc` è una lista (più copie fisiche dello stesso cartellino), `type`: vegetale / animale, `rarity`: comune / non comune / rara / leggendaria |
| `public/data/talents.json` | per ogni talento (`potions`, `ointments`, `elixirs`): `name`, `image` di default, `color` (accento dell'app mentre si pratica quell'arte, es. `"#ff4d6d"`), `minutes` (tempo di preparazione a velocità 1) e `recipes` (coppie di id risorsa, ordine indifferente; la stessa risorsa due volte è ammessa). Coppia assente → composto maleodorante |
| `public/data/config.json` | `successChance`: % di riuscita per livello di precisione (70 / 85 / 100); `speedFactor`: moltiplicatore dei tempi per livello di velocità (1 = tempo normale, 0.75 = −25% tempo, 0.5 = −50% tempo); `idleSeconds` prima del ritorno all'attesa; testi di `stinky` (maleodorante) e `failure` (fallimento); `logPassword` |

Tempo di preparazione = `minutes` dell'arte × `speedFactor` del giocatore. Con i valori attuali:

| Velocità | Pozioni | Unguenti | Elisir |
|---|---|---|---|
| 1 (tempo normale) | 5 min | 10 min | 15 min |
| 2 (−25% tempo) | 3:45 | 7:30 | 11:15 |
| 3 (−50% tempo) | 2:30 | 5 min | 7:30 |

Immagini in `public/images/`: PNG quadrati con sfondo trasparente, consigliati 512×512. Per sostituirne una basta sovrascrivere il file con lo stesso nome; con un nome diverso va aggiornato il percorso nel JSON. `images/app/` contiene il logo (`logo.png`, l'emblema della schermata di attesa) e le icone dell'app installata generate dal logo (`icona-192.png` e `icona-512.png`, sfondo pieno). Una nuova arte (es. fabbro) = nuova chiave in `talents.json` + abilitarla nei giocatori.

### Scontornare immagini con sfondo scuro

`scripts/scontorna_scuro.py` toglie uno sfondo scuro e sfumato da un'illustrazione (JPEG o PNG) e la salva come PNG 512×512 trasparente: bagliori, fumo e fulmini restano semitrasparenti. Gli originali dei risultati sono in `sorgenti/risultati/` (fuori da `public/`, quindi non pubblicati).

```bash
python3 -m venv .venv && .venv/bin/pip install numpy scipy pillow
.venv/bin/python scripts/scontorna_scuro.py sorgenti/risultati/elisir_2.jpeg public/images/risultati/elisir.png 0.12 0.0005
```

I due numeri: soglia di differenza dallo sfondo oltre la quale un pixel è "oggetto pieno" (più bassa = prende anche parti scure, `1` = solo le parti chiare) e dimensione dei buchi da riempire comunque. Valori usati (buchi `0.0005` per tutti):

| Immagine | Sorgente | Soglia |
|---|---|---|
| pozione | `pozione_2.jpeg` | `0.18` |
| elisir | `elisir_2.jpeg` | `0.12` |
| unguento | `unguento.jpeg` | `0.18` |
| maleodorante | `maleodorante.jpeg` | `0.10` |

Per gli sfondi **chiari** (bianco, anche con macchie d'acquerello pallide) c'è `scripts/scontorna_chiaro.py`: l'oggetto principale diventa pieno, il fumo resta semitrasparente. Il secondo numero è la riga (in pixel dell'originale) sopra cui nulla è pieno, di solito l'imboccatura della bottiglia:

```bash
.venv/bin/python scripts/scontorna_chiaro.py sorgenti/risultati/fallimento_2.jpeg public/images/risultati/fallimento.png 0.3 279
```

Il logo dell'app (`public/images/app/logo.png`, usato nella schermata di attesa e nelle icone) viene da `sorgenti/risultati/Enchanted2.png` con `scontorna_scuro.py` soglia `0.25`.

Le icone dell'app (`public/images/app/icona-192.png` e `icona-512.png`) si rigenerano dal logo:

```bash
.venv/bin/python scripts/icona.py public/images/app/logo.png
```

## Stile

I colori di base sono in `src/index.css` (`:root`); il colore d'accento cambia con l'arte scelta (`color` in `talents.json`), oro nelle schermate di attesa e benvenuto. I colori delle rarità sono in `src/components/ResourceCard.tsx`. Font: Cinzel per i titoli, Manrope per i testi.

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

**Aggiornamenti** (codice, dati, immagini): basta riaprire l'app con la rete attiva. I JSON in `data/` vengono riletti subito; il resto della nuova versione viene scaricato in background tutto insieme e compare alla riapertura successiva. Il numero di versione (`version` in `package.json`) è scritto in piccolo in basso a sinistra nella schermata di attesa.

Se il tablet si ricarica o si spegne durante una preparazione, alla riapertura la barra riprende dal punto giusto (o mostra subito il risultato se il tempo è già scaduto).

## Pubblicazione (GitHub Pages)

A ogni push su `main` il workflow `.github/workflows/pages.yml` controlla i dati (`check-data`), fa la build e pubblica `dist/` su GitHub Pages. Se i JSON hanno errori la pubblicazione si ferma e il sito resta alla versione precedente.

Da fare una volta sola: su GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Registro

Ogni preparazione (riuscita, maleodorante, fallita, annullata) viene salvata nel browser del tablet (localStorage) con data e ora, giocatore, arte, risorse con il loro UID, livelli di precisione e velocità, durata, esito e risultato.

Il pulsante **Registro** in basso a destra nella schermata di attesa chiede la password (`logPassword` in `config.json`, per ora `admin`) e apre la consultazione:

- filtri per esito e per giocatore, voci dalla più recente;
- **Scarica JSON**: scarica `crafting-log-<data>.json`;
- **Azzera registro**: dopo la conferma scarica una copia e poi cancella tutte le voci.

Durante la consultazione i cartellini vengono ignorati; dopo 2 minuti di inattività si torna all'attesa.

> La password tiene lontani i giocatori, ma non è una vera protezione: `config.json` si può leggere dal browser. Il registro va scaricato ogni tanto, perché cancellare i dati del browser lo perde.
