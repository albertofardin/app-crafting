import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Embers from "./components/Embers";
import ConfirmModal, { PasswordModal } from "./components/Modal";
import {
  brewingSeconds,
  extract,
  findPlayer,
  findResource,
  findTool,
  loadData,
  resolve,
  speedFactor,
  successChance,
  summary,
  type Accident,
  type Data,
  type OutcomeType,
  type Player,
  type Principle,
  type Resource,
  type ResultItem,
} from "./lib/data";
import { nextAccident } from "./lib/accidents";
import { writeLog, type LogEntry } from "./lib/log";
import { useNfc } from "./lib/useNfc";
import Brewing from "./screens/Brewing";
import Crafting, { slotReady, type Slot } from "./screens/Crafting";
import Pairing, { type Pair } from "./screens/Pairing";
import Idle from "./screens/Idle";
import Logbook from "./screens/Logbook";
import Result from "./screens/Result";
import Welcome from "./screens/Welcome";
import { channels } from "./lib/color";

// componente pronto per il miscelatore: strumento + risorsa → principi
type Worked = { tool: string; tag: string; r: Resource; principles: string[] };
type State =
  | { s: "idle" }
  | { s: "welcome"; player: Player }
  // used: cartellini risorsa già usati in questa ricetta (anche quelli sprecati)
  | {
      s: "crafting";
      player: Player;
      talent: string;
      slots: [Slot, Slot];
      used: string[];
      pairing?: Pair[]; // presente = schermata di abbinamento dei principi
    }
  | {
      s: "brewing";
      player: Player;
      talent: string;
      comps: Worked[];
      pairs?: Pair[]; // assente nelle preparazioni salvate prima dell'abbinamento manuale
      start: number;
      duration: number;
    }
  // accident: incidente da mostrare prima dei risultati (tolto quando il giocatore lo ha letto)
  | { s: "result"; talent?: string; type: OutcomeType; items: ResultItem[]; accident?: Accident }
  | { s: "logbook" };

const IDLE: State = { s: "idle" };
const WORK_MS = 3500; // durata dell'animazione di lavorazione di un componente

// Preparazione e risultato sopravvivono a un ricaricamento della pagina:
// "start" è un orario assoluto, quindi la barra riprende dal punto giusto
// (e se il tempo è già scaduto si passa subito al risultato).
const IN_PROGRESS = "crafting-in-progress";
const restore = (): State => {
  try {
    const s = JSON.parse(localStorage.getItem(IN_PROGRESS) ?? "null");
    if ((s?.s === "brewing" && s.comps) || (s?.s === "result" && s.items))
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
    ];
    urls.forEach((u) => fetch(u).catch(() => {}));
  }, [data]);

  const notify = (msg: string) => setToast({ msg, k: Date.now() });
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
      !["welcome", "crafting", "result", "logbook"].includes(state.s)
    )
      return;
    const touch = () => (lastActivity.current = Date.now());
    window.addEventListener("pointerdown", touch);
    const t = setInterval(() => {
      if (Date.now() - lastActivity.current > data.config.idleSeconds * 1000) {
        setConfirm(false);
        setState(IDLE);
      }
    }, 5000);
    return () => {
      window.removeEventListener("pointerdown", touch);
      clearInterval(t);
    };
  }, [state, data]);

  useNfc((tag) => {
    if (!data || confirm || password || state.s === "logbook") return;
    lastActivity.current = Date.now();
    const player = findPlayer(data, tag);
    const r = findResource(data, tag);

    if (state.s === "idle" || state.s === "welcome") {
      if (player) return setState({ s: "welcome", player });
      return notify(
        r ? "Prima avvicina il tuo ricettario" : "Ricettario non riconosciuto",
      );
    }
    if (state.s === "crafting") {
      if (state.pairing)
        return notify("Abbina i principi e avvia il miscelatore");
      const i = state.slots.findIndex((x) => !slotReady(x));
      if (i < 0) return notify("Componenti pronti: avvia il miscelatore");
      const slot = state.slots[i];
      if (slot.working) return notify("Attendi la fine della lavorazione");
      const setSlot = (x: Slot, used = state.used) =>
        setState({
          ...state,
          used,
          slots: state.slots.map((y, j) => (j === i ? x : y)) as [Slot, Slot],
        });

      // uno strumento sceglie (o cambia) lo strumento del riquadro attivo
      const tool = findTool(data, tag);
      if (tool) return setSlot({ tool: tool.id });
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
          principles: extract(r, slot.tool),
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
      setState({
        ...state,
        slots: state.slots.map((y, j) => (j === i ? next : y)) as [Slot, Slot],
      });
    }, WORK_MS);
    return () => clearTimeout(t);
  }, [state, data]);

  // con i due componenti pronti si passa all'abbinamento (automatico solo se 1 contro 1)
  const openPairing = () => {
    if (state.s !== "crafting" || !state.slots.every(slotReady)) return;
    const single = state.slots.every((x) => x.principles!.length === 1);
    setState({ ...state, pairing: single ? [[0, 0]] : [] });
  };

  const startBrewing = () => {
    if (
      state.s !== "crafting" ||
      !data ||
      !state.slots.every(slotReady) ||
      !state.pairing?.length
    )
      return;
    setState({
      s: "brewing",
      player: state.player,
      talent: state.talent,
      comps: state.slots.map((x) => ({
        tool: x.tool!,
        tag: x.scan!.tag,
        r: x.scan!.r,
        principles: x.principles!,
      })),
      pairs: state.pairing,
      start: Date.now(),
      duration: brewingSeconds(data, state.player, state.talent),
    });
  };

  // coppie scelte, come id di principi; le vecchie preparazioni salvate accoppiano in ordine
  const chosenPairs = (st: Extract<State, { s: "brewing" }>): [string, string][] =>
    (
      st.pairs ??
      st.comps[0].principles
        .slice(0, st.comps[1].principles.length)
        .map((_, i) => [i, i] as Pair)
    ).map(([i, j]) => [st.comps[0].principles[i], st.comps[1].principles[j]]);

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
      pairs: chosenPairs(st),
      precision: st.player.precision,
      speed: st.player.speed,
      durationSeconds: Math.round((Date.now() - st.start) / 1000),
      ...end,
    });

  const finish = useCallback(() => {
    if (state.s !== "brewing" || !data) return;
    const [a, b] = state.comps.map((x) => ({
      tool: x.tool,
      resource: x.r.id,
      principles: x.principles,
    }));
    const { type, items } = resolve(
      data,
      state.player,
      state.talent,
      a,
      b,
      Math.random(),
      chosenPairs(state),
    );
    // i personaggi con accidents: false non subiscono incidenti (e il loro contatore non avanza)
    const accident = state.player.accidents ? nextAccident(data.accidents, state.player.id) : undefined;
    log(state, {
      outcome: type,
      result: type === "failure" ? null : summary(items),
      ...(accident && { accident: { id: accident.id, title: accident.title, call: accident.call } }),
    });
    setConfirm(false);
    setState({ s: "result", talent: state.talent, type, items, accident });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, data]);

  const cancel = () => {
    if (state.s === "brewing")
      log(state, { outcome: "cancelled", result: null });
    setConfirm(false);
    setState(IDLE);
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
    "--primary": channels(talent?.color ?? "var(--gold)"),
  } as CSSProperties;
  const principle = (id: string): Principle =>
    data.principles.find((p) => p.id === id) ?? {
      id,
      name: id,
      color: "#9d94ab",
      type: "",
    };

  return (
    <main className="relative h-full" style={accent}>
      <Embers />
      {state.s === "idle" && <Idle onLogbook={() => setPassword(true)} />}
      {state.s === "logbook" && (
        <Logbook data={data} onClose={() => setState(IDLE)} />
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
              slots: [{}, {}],
              used: [],
            })
          }
        />
      )}
      {state.s === "crafting" && state.pairing && (
        <Pairing
          talent={talent?.name ?? ""}
          player={state.player.name}
          comps={
            state.slots.map((x) => ({
              tool: data.tools.find((t) => t.id === x.tool) ?? data.tools[0],
              resource: x.scan!.r,
              principles: x.principles!.map(principle),
            })) as Parameters<typeof Pairing>[0]["comps"]
          }
          pairs={state.pairing}
          onChange={(pairing) => setState({ ...state, pairing })}
          onBack={() => setState({ ...state, pairing: undefined })}
          onStart={startBrewing}
        />
      )}
      {state.s === "crafting" && !state.pairing && (
        <Crafting
          data={data}
          talent={talent?.name ?? ""}
          player={state.player.name}
          slots={state.slots}
          workMs={WORK_MS}
          onStart={openPairing}
        />
      )}
      {state.s === "brewing" && (
        <Brewing
          talent={talent?.name ?? ""}
          player={state.player.name}
          components={state.comps.map((x) => ({
            tool: data.tools.find((t) => t.id === x.tool) ?? data.tools[0],
            resource: x.r,
            principles: x.principles.map(principle),
          }))}
          pairs={chosenPairs(state).map(([a, b]) => [principle(a), principle(b)])}
          start={state.start}
          duration={state.duration}
          precision={state.player.precision}
          chance={successChance(data, state.player)}
          speed={state.player.speed}
          factor={speedFactor(data, state.player)}
          onDone={finish}
        />
      )}
      {state.s === "result" && (
        <Result
          type={state.type}
          items={state.items}
          accident={state.accident}
          onAccidentRead={() => setState({ ...state, accident: undefined })}
          onDone={() => setState(IDLE)}
        />
      )}

      {state.s !== "idle" && state.s !== "result" && state.s !== "logbook" && (
        <button
          onClick={() => setConfirm(true)}
          className="absolute left-5 top-5 z-10 rounded-full border border-white/10 bg-white/5 px-6 py-2.5 text-lg font-semibold text-fg/80 backdrop-blur transition active:scale-95"
        >
          ← Indietro
        </button>
      )}

      {toast && (
        <div
          key={toast.k}
          className="panel absolute bottom-8 left-1/2 z-10 -translate-x-1/2 rounded-full !border-fail/60 px-8 py-4 text-xl font-semibold text-fail animate-in fade-in slide-in-from-bottom-4"
        >
          {toast.msg}
        </div>
      )}

      {password && (
        <PasswordModal
          open
          password={data.config.logPassword}
          onClose={() => setPassword(false)}
          onSuccess={() => {
            setPassword(false);
            setState({ s: "logbook" });
          }}
        />
      )}

      <ConfirmModal
        open={confirm}
        title="Abbandonare il laboratorio?"
        text={
          state.s === "brewing"
            ? "Il composto sta ancora ribollendo: se te ne vai ora la ricetta andrà perduta, insieme alle risorse."
            : "Vuoi annullare la ricetta e tornare alla schermata iniziale? Le risorse che hai già lavorato non andranno perse."
        }
        cancelLabel="Resta"
        confirmLabel="Abbandona"
        onClose={() => setConfirm(false)}
        onConfirm={cancel}
      />
    </main>
  );
}
