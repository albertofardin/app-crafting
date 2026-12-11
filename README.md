# Laboratorio Alchemico

Webapp offline per tablet orizzontale + lettore NFC: il giocatore scansiona il proprio cartellino, vede la propria scheda (livelli e strumenti), poi esamina una risorsa oppure sceglie un talento (pozioni / unguenti / elisir), lavora da 1 a 4 componenti (strumento + risorsa), compone terzetti di principi e attende la preparazione.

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
| `public/data/players.json` | `id`, `nome`, `nfc` (UID del cartellino); livelli da 1 a 3: `precisione` (quante copie di ogni principio escono da una lavorazione e rischio che un terzetto vada in cenere), `velocità` (riduce i tempi); `analisi` (rarità esaminabili e durata dell'esame); tutti i livelli valgono 1 per un personaggio nuovo; `strumenti`: strumenti che sa usare, es. `["mortar", "alembic"]` (gli altri vengono rifiutati con un avviso); `talenti`: talenti appresi, es. `["potions", "elixirs"]` (gli altri compaiono bloccati); `incidenti` (obbligatorio, `true` / `false`): se il personaggio subisce gli incidenti di laboratorio (`false` = esonerato) |
| `public/data/resources.json` | 12 risorse: `nfc` è una lista (più copie fisiche dello stesso cartellino), `type`: vegetale / animale, `rarity`: comune / non comune / rara / leggendaria, `principles`: per ogni strumento i principi **diversi** estratti (l'ordine non conta; `[]` = lo strumento non ne ricava nulla) |
| `public/data/tools.json` | i 3 strumenti: `nfc`, `name`, `verb` ("triturare"), `working` ("Triturando", durante la lavorazione), `color`, `image` |
| `public/data/principles.json` | i 10 principi: `id`, `name`, `color`, `type` (il tipo di risorsa da cui si ricava: `vegetale` o `animale`), `unique: true` per i principi unici (Quintessenza per le vegetali, Azoth per le animali), che si ricavano solo da una leggendaria del loro tipo (il simbolo è disegnato nel codice, in `src/components/PrincipleBadge.tsx`) |
| `public/data/talents.json` | per ogni talento (`potions`, `ointments`, `elixirs`): `name`, `image` di default, `color` (accento dell'app mentre si pratica quell'arte, es. `"#ff4d6d"`), `minutes` (tempo di preparazione di un terzetto a velocità 1), `recipes`: ognuna con `principles`, un **terzetto** di principi (ordine indifferente, doppioni ammessi, es. `["earth", "earth", "salt"]`), `name`, `description` e `image` facoltativa |
| `public/data/accidents.json` | incidenti di laboratorio: `minBrews` e `maxBrews` (l'incidente arriva a una preparazione estratta a caso in questo intervallo, per personaggio) e `list` con `id`, `title`, `text` (cosa legge il giocatore) e `call` (la chiamata da subire, es. `"CONFUSIONE! per 10 minuti"`) |
| `public/data/config.json` | `yield`: copie di ogni principio per livello di precisione, intervallo `[min, max]` (1 / 1-2 / 2); `failChance`: % di terzetti in cenere per livello di precisione (15 / 5 / 0); `speedFactor`: moltiplicatore dei tempi per livello di velocità (1 = tempo normale, 0.75 = −25% tempo, 0.5 = −50% tempo); `maxComponents`: componenti massimi per preparazione (4); `principlesPerRarity`: quanti principi diversi dà una risorsa (1 / 2 / 3 / 3); `analysis`: nome, descrizione, immagine e colore del pulsante Esamina e, per ogni livello di analisi, `seconds` (durata dell'esame) e `rarities` (rarità esaminabili); `idleSeconds` prima del ritorno all'attesa; testi di `stinky` (maleodorante) e `failure` (miscela in cenere); `adminPasswords`: lista delle parole d'accesso dell'area master e degli UID dei badge master (es. `["admin", "04:A2:3B:1C"]`) |

Tempo di preparazione di una pozione = `minutes` del talento × `speedFactor` del giocatore. Con i valori attuali:

| Velocità | Pozioni | Unguenti | Elisir |
|---|---|---|---|
| 1 (tempo normale) | 1 min | 2 min | 3 min |
| 2 (−25% tempo) | 0:45 | 1:30 | 2:15 |
| 3 (−50% tempo) | 0:30 | 1 min | 1:30 |

Immagini in `public/images/`: PNG quadrati con sfondo trasparente, consigliati 512×512. Per sostituirne una basta sovrascrivere il file con lo stesso nome; con un nome diverso va aggiornato il percorso nel JSON. `images/app/` contiene il logo (`logo.png`, l'emblema della schermata di attesa), la lente di Esamina (`esamina.png`) e le icone dell'app installata generate dal logo (`icona-192.png` e `icona-512.png`, sfondo pieno). Immagini degli strumenti (`images/strumenti/`): vengono da `sorgenti/strumenti/` (`mortaio_3`, `crogiolo_3`, `alambicco_2`, vedi sotto). Un nuovo talento (es. fabbro) = nuova chiave in `talents.json` + abilitarlo nei giocatori.

## Come si gioca

1. Il giocatore avvicina il proprio cartellino: compare la **scheda** con i livelli (Precisione, Velocità, Analisi) e gli strumenti che sa usare (gli altri sono grigi con il lucchetto). Sotto: **Esamina** e i talenti, con il tempo di preparazione di una pozione.
2. **Componenti** (da 1 a `maxComponents`): per ognuno scansiona uno **strumento** e poi una **risorsa**. Uno strumento che il personaggio non sa usare viene rifiutato ("Non sai usare questo strumento") senza consumare nulla; un altro strumento scansionato prima della risorsa sostituisce il precedente. Dopo una breve lavorazione compaiono i **principi** estratti: tanti principi diversi quanti ne dà la rarità (comune 1, non comune 2, rara e leggendaria 3), ognuno nel numero di copie dato dalla precisione (`yield`). Le risorse **vegetali** danno Fuoco, Acqua, Terra, Aria; le **animali** Sale, Zolfo, Mercurio, Etere. Le **leggendarie** danno 3 principi di cui uno **speciale**: con uno strumento il **principio unico** del loro tipo (Fiore dell'Abisso: Quintessenza col mortaio; Cuore di Vermis: Azoth con l'alambicco), con gli altri un principio dell'altro tipo. I principi unici servono per le **ricette uniche**, una per talento (Panacea Verde, Unguento dell'Azoth, Elisir della Pietra Rossa, che li richiede entrambi).
3. Se lo strumento **non ricava nulla**, quella risorsa è persa (il registro la segna come "sprecata") e il riquadro si riapre per riprovare. Dopo ogni lavorazione riuscita si apre un nuovo riquadro, fino al massimo; sotto i componenti c'è la **scorta** di principi.
4. Da 3 principi in su, **Scegli il terzetto**: il giocatore tocca tre principi qualsiasi della scorta (toccandone uno scelto lo toglie). **Una pozione alla volta**: i principi non scelti restano disponibili e la schermata lo dice. Nessun suggerimento su quali terzetti siano ricette; si vede il tempo di preparazione. Prima di avviare si può tornare ai componenti per aggiungerne altri.
5. **Avvia il miscelatore**: durante la preparazione si vedono solo i principi del terzetto (non risorse né strumenti), il tempo, la velocità e la precisione.
6. **Esito**: il terzetto è una ricetta del talento scelto oppure un **composto maleodorante** (sempre, qualunque siano i livelli). Se è una ricetta si tira la **precisione** (`failChance`): se fallisce la pozione va **in cenere**. Il risultato mostra anche i **principi usati** e quelli **ancora disponibili**, con tre scelte: **Prepara un'altra pozione** (con almeno 3 avanzi), **Aggiungi risorse** (si torna ai componenti con gli avanzi in scorta; il massimo di `maxComponents` vale per ogni pozione) oppure **Scarta e torna alla scheda**. Gli avanzi persi (anche con Indietro o per inattività) finiscono nel registro come "principi scartati"; gli avanzi sopravvivono invece a un ricaricamento della pagina. Ogni pozione conta come una preparazione per gli incidenti. I cartellini risorsa già usati restano bloccati finché il giocatore non esce.

**Indietro** (in alto a sinistra): dalla scheda torna all'attesa; da talento, scelta del terzetto, preparazione ed Esamina torna alla **scheda del personaggio**, chiedendo conferma solo se c'è qualcosa da perdere (risorse lavorate, avanzi, preparazione o esame in corso). Per inattività si torna all'attesa.

**Esamina**: il giocatore avvicina solo la risorsa, che non si consuma. Dopo la durata del suo livello di analisi vede, per ogni strumento che sa usare, quali principi se ne ricavano (non le quantità); gli strumenti che non conosce restano bloccati. Una risorsa di rarità troppo alta viene rifiutata ("Non sai ancora esaminare una risorsa rara"). Livelli attuali: 1 = 60 s, solo comuni; 2 = 30 s, fino alle non comuni; 3 = 15 s, tutte.

**Incidenti di laboratorio**: ogni personaggio ha un contatore delle preparazioni completate (non quelle annullate né gli esami). Quando raggiunge una soglia estratta a caso tra `minBrews` e `maxBrews`, a fine preparazione e prima dei risultati compare un incidente casuale (mai lo stesso due volte di fila per quel personaggio) con la chiamata da subire dopo aver preso nota dei risultati; poi il contatore riparte con una nuova soglia. Il registro annota l'incidente. I contatori stanno nel localStorage del tablet (chiave `crafting-accidents`) e "Azzera registro" non li tocca. Solo i personaggi con `"incidenti": true` in `players.json` subiscono incidenti; con `false` sono esonerati (e il loro contatore non avanza).

`check-data` (i test in `src/lib/data.test.ts`) controlla la coerenza dei JSON: livelli e campi dei giocatori (`precision`, `speed`, `analysis`, `tools`, talenti e strumenti esistenti), numero di principi diversi per rarità, principi solo del proprio tipo, leggendarie con esattamente un principio speciale (dell'altro tipo o l'unico del proprio), principi unici solo dalle leggendarie, ogni principio comune ottenibile da almeno due strumenti, ricette di tre principi esistenti e non duplicate. Stampa anche, per ogni talento, la percentuale di terzetti maleodoranti formati a caso e quante ricette può raggiungere ogni personaggio con i suoi strumenti.

## Manuale per i master

`bun run manuale` genera `manuale/Manuale Alchimia.pdf` (A4 orizzontale) dai JSON: regole, parametri (con la tabella delle rarità), principi e matrice risorse × strumenti, una pagina per talento con le ricette (principi, risultato, effetto; le ricette uniche evidenziate) e infine gli incidenti. **Contiene tutte le ricette: è solo per i master.** Va rilanciato dopo ogni modifica ai JSON. Lo script è `scripts/manuale.ts` e non ha dipendenze: serve solo Google Chrome per stampare il PDF (su macOS lo trova da solo, altrimenti `CHROME=/percorso/del/browser bun run manuale`). La cartella `manuale/` è esclusa da git.

### Scontornare immagini con sfondo scuro

`scripts/scontorna_scuro.py` toglie uno sfondo scuro e sfumato da un'illustrazione (JPEG o PNG) e la salva come PNG 512×512 trasparente: bagliori, fumo e fulmini restano semitrasparenti. Gli originali (risultati, strumenti, logo) stanno nella cartella locale `sorgenti/`, esclusa da git: fuori da `public/`, quindi non pubblicati. Servono solo per rifare uno scontorno.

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

I colori di base sono in `src/index.css` (`:root`); il colore d'accento cambia con l'arte scelta (`color` in `talents.json`), oro nelle schermate di attesa e benvenuto. I colori delle rarità sono in `src/components/ComponentCard.tsx`. Il pulsante Esamina usa `analysis.color` di `config.json`. Font: Cinzel per i titoli, Manrope per i testi.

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

Il workflow `.github/workflows/pages.yml` parte solo quando su `main` arriva un aumento di versione fatto con `npm version patch` / `minor` / `major` (commit il cui messaggio è solo il numero, es. `0.4.1`, e che dev'essere l'ultimo del push), oppure a mano da **Actions → GitHub Pages → Run workflow**. Controlla i dati (`check-data`), fa la build e pubblica `dist/` su GitHub Pages. Se i JSON hanno errori la pubblicazione si ferma e il sito resta alla versione precedente.

Da fare una volta sola: su GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Registro

Ogni preparazione (riuscita, maleodorante, in cenere, annullata), ogni risorsa sprecata, ogni gruppo di principi avanzati scartati e ogni esame vengono salvati nel browser del tablet (localStorage) con data e ora, giocatore, talento, risorse con il loro UID e i principi estratti, terzetti formati, livelli (P precisione, V velocità), durata, esito e risultato.

Quando cambia il formato dei dati salvati (`SCHEMA` in `src/lib/log.ts`, ora `3`: terzetti al posto delle coppie), al primo avvio della nuova versione il tablet cancella il registro e la preparazione in corso del formato vecchio: scarica il registro prima di aggiornare se ti serve.

Il pulsante **CONFIG** in basso a destra nella schermata di attesa chiede la parola d'accesso: si digita una delle `adminPasswords` di `config.json` (per ora `admin`) oppure si avvicina il proprio **badge master**, il cui UID va aggiunto alla stessa lista. Maiuscole, spazi e separatori non contano, come per i cartellini. Si apre l'**area master** (Registro, Risorse, Strumenti, Personaggi, vedi sotto); il registro offre:

- filtri per esito e per giocatore, voci dalla più recente;
- **Scarica JSON**: scarica `crafting-log-<data>.json`;
- **Azzera registro**: dopo la conferma scarica una copia e poi cancella tutte le voci.

Nell'area master i cartellini servono solo ad assegnarli (sotto); dopo 2 minuti di inattività si torna all'attesa.

> La password tiene lontani i giocatori, ma non è una vera protezione: `config.json` si può leggere dal browser. Il registro va scaricato ogni tanto, perché cancellare i dati del browser lo perde.

## Cartellini e personaggi dal tablet

Nell'area master:

- **Risorse** e **Strumenti**: elenco con immagine, nome, tipo, rarità e numero di cartellini (in rosso se nessuno). Toccandone uno si vedono i suoi UID, ognuno con **Rimuovi**; **+ Aggiungi cartellino** attende una scansione e aggiunge l'UID.
- **Personaggi**: nome, cartellino (**Assegna** / **Cambia cartellino** con una scansione), precisione, velocità, analisi, talenti, strumenti e incidenti; **+ Nuovo personaggio** ed **Elimina personaggio**. L'`id` di un personaggio nuovo segue il nome; quello dei personaggi esistenti non cambia (lo usano registro e contatori degli incidenti).
- Se il cartellino scansionato è già di un'altra risorsa, strumento o personaggio, l'app dice di chi è e chiede se spostarlo; i badge master vengono rifiutati.

Le modifiche valgono subito e restano nel browser del tablet (chiave `crafting-edits`), anche dopo un ricaricamento. Per non perderle alla prossima versione:

1. **Invia JSON** apre il menu di condivisione del dispositivo (Mail, Gmail, Drive, AirDrop…) con i file modificati (`players.json`, `resources.json`, `tools.json`), già nel formato del repo; dove la condivisione di file non c'è (es. Chrome su Android) i file si scaricano.
2. Copia i file in `public/data/`, lancia `bun run check-data`, fai il commit e pubblica una nuova versione.
3. Quando il tablet carica la versione che contiene già quelle modifiche, le copie locali si cancellano da sole.

Se nel frattempo è stata pubblicata una versione diversa di uno di quei file, le modifiche locali continuano a valere (nessuna perdita) ma la pagina avvisa: inviale e uniscile a mano, oppure **Scarta modifiche** per tornare ai dati pubblicati.
