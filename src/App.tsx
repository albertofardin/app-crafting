import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Embers from "./components/Embers";
import { groupPrinciples } from "./components/PrincipleBadge";
import ConfirmModal, { PasswordModal } from "./components/Modal";
import {
  analysisLevel,
  brewingSeconds,
  extract,
  extractable,
  failChance,
  findPlayer,
  fromPlayer,
  isMasterKey,
  findResource,
  findTool,
  loadData,
  principleOf,
  resolve,
  speedFactor,
  summary,
  type Accident,
  type Data,
  type OutcomeType,
  type Player,
  type Resource,
  type ResultItem,
} from "./lib/data";
import { nextAccident } from "./lib/accidents";
import { saveEdit, type EditFile } from "./lib/edits";
import { resetOldData, writeLog as saveLog, type LogEntry } from "./lib/log";
import { useNfc } from "./lib/useNfc";
import Analysis from "./screens/Analysis";
import Brewing from "./screens/Brewing";
import Crafting, { MIN_PRINCIPLES, pool, slotReady, type Slot } from "./screens/Crafting";
import Triplets, { type Triplet } from "./screens/Triplets";
import Idle from "./screens/Idle";
import Admin, { type AdminPage } from "./screens/Admin";
import Result from "./screens/Result";
import Welcome from "./screens/Welcome";
import { channels } from "./lib/color";

// componente pronto per il miscelatore: strumento + risorsa → principi (con i doppioni)
type Worked = { tool: string; tag: string; r: Resource; principles: string[] };
type State =
  | { s: "idle" }
  | { s: "welcome"; player: Player }
  // used: cartellini risorsa già usati in questa sessione (anche quelli sprecati);
  // stock: principi avanzati dalle pozioni precedenti, da usare o scartare
  | {
      s: "crafting";
      player: Player;
      talent: string;
      slots: Slot[];
      used: string[];
      stock: string[];
      triplet?: Triplet; // presente = schermata di scelta del terzetto
    }
  | {
      s: "brewing";
      player: Player;
      talent: string;
      comps: Worked[]; // componenti lavorati per questa pozione
      triplets: string[][]; // il terzetto scelto (lista per il formato del registro)
      rest: string[]; // principi avanzati
      used: string[];
      start: number;
      duration: number;
    }
  // esame di una risorsa: scan assente = in attesa della risorsa
  | { s: "analysis"; player: Player; scan?: { tag: string; r: Resource }; start?: number; done?: boolean }
  // accident: incidente da mostrare prima dei risultati (tolto quando il giocatore lo ha letto)
  | {
      s: "result";
      player: Player;
      talent: string;
      type: OutcomeType;
      items: ResultItem[];
      accident?: Accident;
      triplet: string[];
      rest: string[];
      used: string[];
    }
  | { s: "admin"; page?: AdminPage };

const IDLE: State = { s: "idle" };
const WORK_MS = 3500; // durata dell'animazione di lavorazione di un componente

// Preparazione e risultato sopravvivono a un ricaricamento della pagina:
// "start" è un orario assoluto, quindi la barra riprende dal punto giusto
// (e se il tempo è già scaduto si passa subito al risultato).
const IN_PROGRESS = "crafting-in-progress";
// i salvataggi delle versioni con le coppie di principi non sono più leggibili
resetOldData([IN_PROGRESS]);
const restore = (): State => {
  try {
    const s = JSON.parse(localStorage.getItem(IN_PROGRESS) ?? "null");
    // i salvataggi della versione con più terzetti per miscela (senza avanzi) si scartano
    if ((s?.s === "brewing" && s.rest) || (s?.s === "result" && s.rest))
      return s;
  } catch {
    // salvataggio illeggibile: si riparte dall'attesa
  }
  return IDLE;
};

export default function App() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState<string>();
  const [state, setState] = useState<State>(restore);

  useEffect(() => {
    try {
      if (state.s === "brewing" || state.s === "result")
        localStorage.setItem(IN_PROGRESS, JSON.stringify(state));
      else localStorage.removeItem(IN_PROGRESS);
    } catch (e) {
      console.error("Stato non salvato", e);
    }
  }, [state]);
  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState(false);
  const [toast, setToast] = useState<{ msg: string; k: number }>();
  const lastActivity = useRef(Date.now());

  useEffect(() => {
    loadData().then(setData, (e) => setError(String(e)));
  }, []);

  // pre-carica tutte le immagini così finiscono nella cache offline
  useEffect(() => {
    if (!data) return;
    const urls = [
      ...data.resources.map((r) => r.image),
      ...data.tools.map((t) => t.image),
      ...Object.values(data.talents).flatMap((a) => [
        a.image,
        ...a.recipes.flatMap((r) => r.image ?? []),
      ]),
      data.config.stinky.image,
      data.config.failure.image,
      data.config.analysis.image,
    ];
    urls.forEach((u) => fetch(u).catch(() => {}));
  }, [data]);

  const notify = (msg: string) => setToast({ msg, k: Date.now() });
  // registro pieno: le voci non salvate andrebbero perse in silenzio
  const writeLog = (e: LogEntry) =>
    saveLog(e) || notify("Registro pieno: avvisa un master (scaricare e azzerare il registro)");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // schermo sempre acceso (Screen Wake Lock), richiesto di nuovo quando la pagina torna visibile
  useEffect(() => {
    const lock = () => navigator.wakeLock?.request("screen").catch(() => {});
    lock();
    document.addEventListener("visibilitychange", lock);
    return () => document.removeEventListener("visibilitychange", lock);
  }, []);

  // ritorno automatico all'attesa se il giocatore si allontana (non durante la preparazione)
  useEffect(() => {
    lastActivity.current = Date.now();
    if (
      !data ||
      !["welcome", "crafting", "result", "admin", "analysis"].includes(state.s)
    )
      return;
    const touch = () => (lastActivity.current = Date.now());
    window.addEventListener("pointerdown", touch);
    const t = setInterval(() => {
      if (Date.now() - lastActivity.current > data.config.idleSeconds * 1000) leave("idle");
    }, 5000);
    return () => {
      window.removeEventListener("pointerdown", touch);
      clearInterval(t);
    };
  }, [state, data]);

  const openAdmin = () => {
    setPassword(false);
    setState({ s: "admin" });
  };

  // modifiche dalla pagina admin: subito in uso e salvate sul tablet (edits.ts)
  const saveData = <F extends EditFile>(file: F, list: Data[F]) => {
    setData((d) => d && { ...d, [file]: list });
    const raw = file === "players" ? (list as Player[]).map(fromPlayer) : list;
    if (!saveEdit(file, raw)) notify("Spazio del browser esaurito: modifica non salvata");
  };

  useNfc((tag) => {
    lastActivity.current = Date.now();
    // badge master letto senza passare dal campo (Web NFC, o campo senza focus)
    if (data && password && isMasterKey(data, tag)) return openAdmin();
    // nella pagina admin i cartellini li gestisce Admin
    if (!data || confirm || password || state.s === "admin") return;
    const player = findPlayer(data, tag);
    const r = findResource(data, tag);

    if (state.s === "idle" || state.s === "welcome") {
      if (player) return setState({ s: "welcome", player });
      return notify(
        r ? "Prima avvicina il tuo ricettario" : "Ricettario non riconosciuto",
      );
    }
    if (state.s === "analysis") {
      const level = analysisLevel(data, state.player);
      if (state.scan && !state.done) return notify("Attendi la fine dell'esame");
      if (findTool(data, tag)) return notify("Per esaminare basta avvicinare la risorsa");
      if (!r)
        return notify(player ? "Questo è un cartellino personaggio: avvicina una risorsa" : "Cartellino non riconosciuto");
      if (!level.rarities.includes(r.rarity))
        return notify(`Non sai ancora esaminare una risorsa ${r.rarity}`);
      return setState({ ...state, scan: { tag, r }, start: Date.now(), done: false });
    }
    if (state.s === "crafting") {
      if (state.triplet) return notify("Scegli il terzetto e avvia il miscelatore");
      const i = state.slots.findIndex((x) => !slotReady(x));
      if (i < 0)
        return notify(`Hai già ${data.config.maxComponents} componenti: scegli il terzetto`);
      const slot = state.slots[i];
      if (slot.working) return notify("Attendi la fine della lavorazione");
      const setSlot = (x: Slot, used = state.used) =>
        setState({
          ...state,
          used,
          slots: state.slots.map((y, j) => (j === i ? x : y)),
        });

      // uno strumento sceglie (o cambia) lo strumento del riquadro attivo,
      // ma solo se il giocatore sa usarlo
      const tool = findTool(data, tag);
      if (tool) {
        if (!state.player.tools.includes(tool.id))
          return notify(`Non sai usare questo strumento: ${tool.name}`);
        return setSlot({ tool: tool.id });
      }
      if (!r)
        return notify(
          player
            ? "Questo è un cartellino personaggio: avvicina uno strumento o una risorsa"
            : "Cartellino non riconosciuto",
        );
      if (!slot.tool) return notify("Prima avvicina uno strumento");
      if (state.used.includes(tag))
        return notify("Hai già usato questo cartellino");
      setSlot(
        {
          tool: slot.tool,
          scan: { tag, r },
          principles: extract(data, state.player, r, slot.tool),
          working: true,
        },
        [...state.used, tag],
      );
    }
  });

  // fine della lavorazione di un componente: compaiono i principi, oppure lo
  // strumento non ne ricava nulla e la risorsa va persa (il riquadro si riapre)
  useEffect(() => {
    if (state.s !== "crafting" || !data) return;
    const i = state.slots.findIndex((x) => x.working);
    if (i < 0) return;
    const t = setTimeout(() => {
      const x = state.slots[i];
      let next: Slot = { ...x, working: false };
      if (!x.principles?.length && x.scan && x.tool) {
        next = {
          tool: x.tool,
          wasted: { tool: x.tool, resource: x.scan.r.id },
        };
        writeLog({
          date: new Date().toISOString(),
          player: { id: state.player.id, name: state.player.name },
          talent: state.talent,
          resources: [
            {
              id: x.scan.r.id,
              name: x.scan.r.name,
              tag: x.scan.tag,
              tool: x.tool,
              principles: [],
            },
          ],
          precision: state.player.precision,
          speed: state.player.speed,
          durationSeconds: 0,
          outcome: "wasted",
          result: null,
        });
      }
      const slots = state.slots.map((y, j) => (j === i ? next : y));
      // componente pronto: si apre un nuovo riquadro, fino al massimo
      if (slots.every(slotReady) && slots.length < data.config.maxComponents)
        slots.push({});
      setState({ ...state, slots });
    }, WORK_MS);
    return () => clearTimeout(t);
  }, [state, data]);

  // scorta completa: avanzi delle pozioni precedenti, poi i componenti nuovi
  const fullPool = (st: Extract<State, { s: "crafting" }>) => [...st.stock, ...pool(st.slots)];

  // con almeno un terzetto possibile si passa alla scelta del terzetto
  const openTriplets = () => {
    if (state.s !== "crafting" || fullPool(state).length < MIN_PRINCIPLES) return;
    if (state.slots.some((x) => x.working)) return;
    setState({ ...state, triplet: [] });
  };

  const startBrewing = () => {
    if (state.s !== "crafting" || !data || state.triplet?.length !== 3) return;
    const all = fullPool(state);
    const pick = state.triplet;
    setState({
      s: "brewing",
      player: state.player,
      talent: state.talent,
      comps: state.slots.filter(slotReady).map((x) => ({
        tool: x.tool!,
        tag: x.scan!.tag,
        r: x.scan!.r,
        principles: x.principles!,
      })),
      triplets: [pick.map((i) => all[i])],
      rest: all.filter((_, i) => !pick.includes(i)),
      used: state.used,
      start: Date.now(),
      duration: brewingSeconds(data, state.player, state.talent),
    });
  };

  // dopo il risultato: si continua con gli avanzi (altra pozione, oppure prima altre risorse)
  const continueWith = (st: Extract<State, { s: "result" }>, choose: boolean) =>
    setState({
      s: "crafting",
      player: st.player,
      talent: st.talent,
      slots: [{}],
      used: st.used,
      stock: st.rest,
      ...(choose && { triplet: [] }),
    });

  // uscita: con Indietro / "Esci" si torna alla scheda del personaggio, per inattività
  // all'attesa. Gli avanzi si perdono e il registro li annota.
  const leave = (to: "welcome" | "idle" = "welcome") => {
    const st = state;
    const lost = st.s === "crafting" ? st.stock : st.s === "brewing" || st.s === "result" ? st.rest : [];
    if (data && lost.length && "player" in st && "talent" in st)
      writeLog({
        date: new Date().toISOString(),
        player: { id: st.player.id, name: st.player.name },
        talent: st.talent,
        resources: [],
        precision: st.player.precision,
        speed: st.player.speed,
        durationSeconds: 0,
        outcome: "discarded",
        result: groupPrinciples(lost.map((x) => principleOf(data, x)))
          .map(({ p, qty }) => (qty > 1 ? `${p.name} ×${qty}` : p.name))
          .join(", "),
      });
    setConfirm(false);
    setState(to === "welcome" && "player" in st ? { s: "welcome", player: st.player } : IDLE);
  };

  // Indietro chiede conferma solo se c'è qualcosa da perdere
  const back = () => {
    const st = state;
    const risky =
      st.s === "brewing" ||
      (st.s === "analysis" && !!st.scan && !st.done) ||
      (st.s === "crafting" && (st.stock.length > 0 || st.slots.some((x) => x.scan || x.working)));
    if (risky) return setConfirm(true);
    if (st.s === "welcome") return setState(IDLE);
    leave();
  };

  const log = (
    st: Extract<State, { s: "brewing" }>,
    end: Pick<LogEntry, "outcome" | "result" | "accident">,
  ) =>
    writeLog({
      date: new Date().toISOString(),
      player: { id: st.player.id, name: st.player.name },
      talent: st.talent,
      resources: st.comps.map((x) => ({
        id: x.r.id,
        name: x.r.name,
        tag: x.tag,
        tool: x.tool,
        principles: x.principles,
      })),
      triplets: st.triplets,
      precision: st.player.precision,
      speed: st.player.speed,
      durationSeconds: Math.round((Date.now() - st.start) / 1000),
      ...end,
    });

  const finish = useCallback(() => {
    if (state.s !== "brewing" || !data) return;
    const { type, items } = resolve(data, state.player, state.talent, state.triplets);
    // i personaggi con accidents: false non subiscono incidenti (e il loro contatore non avanza)
    const accident = state.player.accidents ? nextAccident(data.accidents, state.player.id) : undefined;
    log(state, {
      outcome: type,
      result: summary(items),
      ...(accident && { accident: { id: accident.id, title: accident.title, call: accident.call } }),
    });
    setConfirm(false);
    setState({
      s: "result",
      player: state.player,
      talent: state.talent,
      type,
      items,
      accident,
      triplet: state.triplets[0],
      rest: state.rest,
      used: state.used,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, data]);

  // fine dell'esame: si mostra l'esito e si annota nel registro
  const analysisDone = useCallback(() => {
    if (state.s !== "analysis" || !state.scan || !data) return;
    const { r, tag } = state.scan;
    const known = data.tools.filter((t) => state.player.tools.includes(t.id));
    writeLog({
      date: new Date().toISOString(),
      player: { id: state.player.id, name: state.player.name },
      talent: "analysis",
      resources: [{ id: r.id, name: r.name, tag }],
      precision: state.player.precision,
      speed: state.player.speed,
      durationSeconds: Math.round((Date.now() - (state.start ?? Date.now())) / 1000),
      outcome: "analysis",
      result: known
        .map((t) => {
          const ps = extractable(r, t.id).map((x) => principleOf(data, x).name);
          return `${t.name}: ${ps.length ? ps.join(", ") : "nulla"}`;
        })
        .join(" · "),
    });
    setState({ ...state, done: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, data]);

  const cancel = () => {
    if (state.s === "brewing")
      log(state, { outcome: "cancelled", result: null });
    leave();
  };

  if (error)
    return (
      <div className="flex h-full items-center justify-center p-10 text-center text-fail">
        Errore nel caricamento dei dati: {error}
      </div>
    );
  if (!data) return null;

  // colore d'accento: quello dell'arte in corso (talents.json), altrimenti oro
  const talent =
    "talent" in state && state.talent ? data.talents[state.talent] : undefined;
  const accent = {
    "--primary": channels(
      state.s === "analysis" ? data.config.analysis.color : (talent?.color ?? "var(--gold)"),
    ),
  } as CSSProperties;
  const principle = (id: string) => principleOf(data, id);

  return (
    <main className="relative h-full" style={accent}>
      <Embers />
      {state.s === "idle" && <Idle onAdmin={() => setPassword(true)} />}
      {state.s === "admin" && (
        <Admin
          data={data}
          page={state.page}
          onPage={(page) => setState({ s: "admin", page })}
          onSave={saveData}
          onClose={() => setState(IDLE)}
          notify={notify}
        />
      )}
      {state.s === "welcome" && (
        <Welcome
          data={data}
          player={state.player}
          onChoose={(a) =>
            setState({
              s: "crafting",
              player: state.player,
              talent: a,
              slots: [{}],
              used: [],
              stock: [],
            })
          }
          onAnalyze={() => setState({ s: "analysis", player: state.player })}
        />
      )}
      {state.s === "analysis" && (
        <Analysis
          data={data}
          player={state.player}
          level={analysisLevel(data, state.player)}
          resource={state.scan?.r}
          start={state.start}
          done={state.done}
          onDone={analysisDone}
          onAgain={() => setState({ s: "analysis", player: state.player })}
          onClose={() => setState({ s: "welcome", player: state.player })}
        />
      )}
      {state.s === "crafting" && state.triplet && (
        <Triplets
          talent={talent?.name ?? ""}
          player={state.player.name}
          groups={[
            ...(state.stock.length ? [{ label: "Avanzati", principles: state.stock.map(principle) }] : []),
            ...state.slots.filter(slotReady).map((x) => ({
              label: x.scan!.r.name,
              image: x.scan!.r.image,
              principles: x.principles!.map(principle),
            })),
          ]}
          triplet={state.triplet}
          canAddComponent={state.slots.some((x) => !slotReady(x))}
          seconds={brewingSeconds(data, state.player, state.talent)}
          onChange={(triplet) => setState({ ...state, triplet })}
          onBack={() => setState({ ...state, triplet: undefined })}
          onStart={startBrewing}
        />
      )}
      {state.s === "crafting" && !state.triplet && (
        <Crafting
          data={data}
          talent={talent?.name ?? ""}
          player={state.player.name}
          slots={state.slots}
          carried={state.stock}
          max={data.config.maxComponents}
          workMs={WORK_MS}
          onStart={openTriplets}
        />
      )}
      {state.s === "brewing" && (
        <Brewing
          talent={talent?.name ?? ""}
          player={state.player.name}
          triplets={state.triplets.map((t) => t.map(principle))}
          start={state.start}
          duration={state.duration}
          speed={state.player.speed}
          factor={speedFactor(data, state.player)}
          precision={state.player.precision}
          fail={failChance(data, state.player)}
          onDone={finish}
        />
      )}
      {state.s === "result" && (
        <Result
          type={state.type}
          items={state.items}
          accident={state.accident}
          triplet={state.triplet.map(principle)}
          rest={state.rest.map(principle)}
          onAccidentRead={() => setState({ ...state, accident: undefined })}
          onAnother={() => continueWith(state, true)}
          onAddResources={() => continueWith(state, false)}
          onLeave={() => leave()}
        />
      )}

      {state.s !== "idle" && state.s !== "result" && state.s !== "admin" && (
        <button
          onClick={back}
          className="absolute left-5 top-5 z-10 rounded-full border border-white/10 bg-white/5 px-6 py-2.5 text-lg font-semibold text-fg/80 backdrop-blur transition active:scale-95"
        >
          ← Indietro
        </button>
      )}

      {toast && (
        <div
          key={toast.k}
          className="pointer-events-none absolute inset-x-0 bottom-8 z-10 flex justify-center"
        >
          <span className="panel rounded-full !border-fail/60 px-8 py-4 text-xl font-semibold text-fail in-up [--in-d:300ms]">
            {toast.msg}
          </span>
        </div>
      )}

      {password && (
        <PasswordModal
          open
          check={(v) => isMasterKey(data, v)}
          onClose={() => setPassword(false)}
          onSuccess={openAdmin}
        />
      )}

      <ConfirmModal
        open={confirm}
        title="Tornare alla scheda?"
        text={
          state.s === "brewing"
            ? `Il composto sta ancora ribollendo: se te ne vai ora la pozione andrà perduta, insieme alle risorse${state.rest.length ? " e ai principi avanzati" : ""}.`
            : state.s === "analysis"
              ? "Vuoi interrompere l'esame e tornare alla scheda del personaggio?"
              : `Vuoi lasciare questa ricetta e tornare alla scheda del personaggio? Le risorse che hai appena lavorato non andranno perse.${
                  state.s === "crafting" && state.stock.length ? " I principi avanzati dalle pozioni precedenti invece sì." : ""
                }`
        }
        cancelLabel="Resta"
        confirmLabel="Abbandona"
        onClose={() => setConfirm(false)}
        onConfirm={cancel}
      />
    </main>
  );
}
