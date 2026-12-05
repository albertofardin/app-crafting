# Laboratorio Alchemico

Webapp offline per tablet orizzontale + lettore NFC: il giocatore scansiona il proprio cartellino, sceglie un talento (pozioni / unguenti / elisir), lavora 2 componenti (strumento + risorsa) e attende la preparazione.

```bash
bun install
bun dev            # sviluppo (http://localhost:5173)
bun run build      # build statica in dist/
bun run preview    # serve dist/ (offline attivo solo in build)
bun run check-data # controlla i JSON dopo averli modificati
bun run manuale    # rigenera il manuale PDF per i master (manuale/Manuale Alchimia.pdf)
```

## Dati (modificabili a mano, anche dentro `dist/data/` dopo la build)

| File | Contenuto |
|---|---|
| `public/data/players.json` | `nfc` (UID del cartellino), `precision` (1-3: probabilità di riuscita), `speed` (1-3: riduce i tempi), `talents`: talenti appresi, es. `["potions", "elixirs"]` (gli altri compaiono bloccati); `accidents` (obbligatorio, `true` / `false`): se il personaggio subisce gli incidenti di laboratorio (`false` = esonerato) |
| `public/data/resources.json` | 12 risorse: `nfc` è una lista (più copie fisiche dello stesso cartellino), `type`: vegetale / animale, `rarity`: comune / non comune / rara / leggendaria, `principles`: per ogni strumento i principi estratti (l'ordine non conta; `[]` = lo strumento non ne ricava nulla) |
| `public/data/tools.json` | i 3 strumenti: `nfc`, `name`, `verb` ("triturare"), `working` ("Triturando", durante la lavorazione), `color`, `image` |
| `public/data/principles.json` | gli 8 principi: `id`, `name`, `color`, `type` (il tipo di risorsa da cui si ricava: `vegetale` o `animale`) (il simbolo è disegnato nel codice, in `src/components/PrincipleBadge.tsx`) |
| `public/data/talents.json` | per ogni talento (`potions`, `ointments`, `elixirs`): `name`, `image` di default, `color` (accento dell'app mentre si pratica quell'arte, es. `"#ff4d6d"`), `minutes` (tempo di preparazione a velocità 1), `recipes` (coppie di principi, ordine indifferente) e `specials` (ricette speciali su una coppia di risorse, con qualunque strumento) |
| `public/data/accidents.json` | incidenti di laboratorio: `minBrews` e `maxBrews` (l'incidente arriva a una preparazione estratta a caso in questo intervallo, per personaggio) e `list` con `id`, `title`, `text` (cosa legge il giocatore) e `call` (la chiamata da subire, es. `"CONFUSIONE! per 10 minuti"`) |
| `public/data/config.json` | `successChance`: % di riuscita per livello di precisione (70 / 85 / 100); `speedFactor`: moltiplicatore dei tempi per livello di velocità (1 = tempo normale, 0.75 = −25% tempo, 0.5 = −50% tempo); `principlesPerRarity`: quanti principi dà una risorsa (1 / 2 / 3 / 3); `stinkyTarget`: % di maleodoranti a cui tendere (60); `idleSeconds` prima del ritorno all'attesa; testi di `stinky` (maleodorante) e `failure` (fallimento); `logPassword` |

Tempo di preparazione = `minutes` del talento × `speedFactor` del giocatore. Con i valori attuali:

| Velocità | Pozioni | Unguenti | Elisir |
|---|---|---|---|
| 1 (tempo normale) | 5 min | 10 min | 15 min |
| 2 (−25% tempo) | 3:45 | 7:30 | 11:15 |
| 3 (−50% tempo) | 2:30 | 5 min | 7:30 |

Immagini in `public/images/`: PNG quadrati con sfondo trasparente, consigliati 512×512. Per sostituirne una basta sovrascrivere il file con lo stesso nome; con un nome diverso va aggiornato il percorso nel JSON. `images/app/` contiene il logo (`logo.png`, l'emblema della schermata di attesa) e le icone dell'app installata generate dal logo (`icona-192.png` e `icona-512.png`, sfondo pieno). Immagini degli strumenti (`images/strumenti/`): vengono da `sorgenti/strumenti/` (`mortaio_3`, `crogiolo_3`, `alambicco_2`, vedi sotto). Un nuovo talento (es. fabbro) = nuova chiave in `talents.json` + abilitarlo nei giocatori.

## Strumenti e principi

1. Per ogni componente il giocatore scansiona uno **strumento** (Mortaio e pestello `TOOL-01`, Crogiolo `TOOL-02`, Alambicco `TOOL-03`) e poi una **risorsa**. Dopo una breve lavorazione compaiono i **principi** estratti: comune 1, non comune 2, rara e leggendaria 3. Le risorse **vegetali** danno Fuoco, Acqua, Terra, Aria; le **animali** Sale, Zolfo, Mercurio, Etere; solo le **leggendarie** possono dare anche principi dell'altro tipo. Così una ricetta di due elementi richiede due vegetali, una di due principi alchemici due animali, una mista una risorsa per tipo. Scansionare un altro strumento prima della risorsa lo sostituisce.
2. Se lo strumento **non ricava nulla**, quella risorsa è persa (il registro la segna come "sprecata") e il riquadro si riapre per riprovare.
3. Con i due componenti pronti, **Abbina i principi** apre la schermata del miscelatore: il giocatore unisce a mano un principio del primo componente con uno del secondo (tocca uno da una parte e uno dall'altra; toccando una coppia la scioglie). Ogni principio si usa una volta; quelli lasciati spaiati vanno persi e la schermata lo segnala. Serve almeno una coppia; se entrambi i componenti hanno un solo principio la coppia si forma da sola. Nessun suggerimento su quali coppie siano ricette. **Avvia il miscelatore** fa partire la preparazione; prima si può ancora tornare ai componenti senza perdere le risorse lavorate. Le coppie scelte finiscono nel registro.
4. Ogni coppia è una ricetta del talento scelto oppure un **composto maleodorante**; coppie uguali si sommano (es. "Pozione di Brace Vitale ×2"). Il risultato mostra tutte le righe.
5. Le **ricette speciali** (`specials`, quelle con le risorse leggendarie) valgono per quella coppia di risorse con qualunque strumento, hanno la precedenza e danno 1 risultato.
6. La **precisione** si tira a fine brewing, solo se la miscela darebbe almeno una ricetta: se fallisce le risorse sono perse e non si ottiene nulla, ma la combinazione era giusta e si può ritentare con nuove copie delle stesse risorse. Una miscela tutta maleodorante resta tale qualunque sia la precisione: quelle coppie non daranno mai altro, bisogna cambiare risorse o strumenti.

7. **Incidenti di laboratorio**: ogni personaggio ha un contatore delle preparazioni completate (non quelle annullate). Quando raggiunge una soglia estratta a caso tra `minBrews` e `maxBrews`, a fine preparazione e prima dei risultati compare un incidente casuale (mai lo stesso due volte di fila per quel personaggio) con la chiamata da subire dopo aver preso nota dei risultati; poi il contatore riparte con una nuova soglia. Il registro annota l'incidente. I contatori stanno nel localStorage del tablet (chiave `crafting-accidents`) e "Azzera registro" non li tocca. Solo i personaggi con `"accidents": true` in `players.json` subiscono incidenti; con `false` sono esonerati (e il loro contatore non avanza).

`check-data` controlla che ogni risorsa abbia il numero giusto di principi per la sua rarità e solo principi del proprio tipo (tranne le leggendarie), calcola su tutte le combinazioni possibili (ogni principio di un componente con ogni principio dell'altro, cioè chi abbina a caso) la percentuale di coppie maleodoranti di ogni talento (deve restare entro ±5 punti da `stinkyTarget`) e segnala le ricette che nessuna combinazione può produrre.

## Manuale per i master

`bun run manuale` fa la build, apre l'app in Chrome headless (servita da `vite preview`), ne fotografa le schermate simulando le scansioni NFC e genera `manuale/Manuale Alchimia.pdf` (A4 orizzontale). Il manuale contiene regole, schermate, parametri e personaggi, strumenti, principi, la matrice risorse × strumenti, le schede delle risorse e, per ogni talento, la matrice dei principi e le ricette con esempi di combinazioni. **Contiene tutte le ricette: è solo per i master.** Va rilanciato dopo ogni modifica ai JSON. Lo script è `scripts/manuale.ts` e non ha dipendenze: serve solo Google Chrome (su macOS lo trova da solo, altrimenti `CHROME=/percorso/del/browser bun run manuale`). La cartella `manuale/` è esclusa da git.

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

Per oggetti fatti di più parti con spazi vuoti in mezzo (come l'alambicco) si aggiunge la dimensione massima dei buchi da riempire e, se serve, i rettangoli in cui riempirli comunque (es. un riflesso bianco dentro la fiasca):

```bash
.venv/bin/python scripts/scontorna_chiaro.py sorgenti/strumenti/alambicco_2.jpeg public/images/strumenti/alambicco.png 0.3 180 0.003 355,560,385,590
.venv/bin/python scripts/scontorna_chiaro.py sorgenti/strumenti/mortaio_3.jpeg public/images/strumenti/mortaio.png 0.3 0
.venv/bin/python scripts/scontorna_chiaro.py sorgenti/strumenti/crogiolo_3.jpeg public/images/strumenti/crogiolo.png 0.3 185 0.003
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
