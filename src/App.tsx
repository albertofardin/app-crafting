import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Embers from "./components/Embers";
import ConfirmModal, { PasswordModal } from "./components/Modal";
import {
  brewingSeconds,
  findPlayer,
  findResource,
  loadData,
  resolve,
  speedFactor,
  successChance,
  type Data,
  type Outcome,
  type OutcomeType,
  type Player,
  type Resource,
} from "./lib/data";
import { writeLog, type LogEntry } from "./lib/log";
import { useNfc } from "./lib/useNfc";
import Brewing from "./screens/Brewing";
import Crafting from "./screens/Crafting";
import Idle from "./screens/Idle";
import Logbook from "./screens/Logbook";
import Result from "./screens/Result";
import Welcome from "./screens/Welcome";

type Scan = { tag: string; r: Resource };
type State =
  | { s: "idle" }
  | { s: "welcome"; player: Player }
  | { s: "crafting"; player: Player; talent: string; scans: Scan[] }
  | { s: "brewing"; player: Player; talent: string; scans: Scan[]; start: number; duration: number }
  | { s: "result"; talent?: string; type: OutcomeType; outcome: Outcome }
  | { s: "logbook" };

const IDLE: State = { s: "idle" };

// Preparazione e risultato sopravvivono a un ricaricamento della pagina:
// "start" è un orario assoluto, quindi la barra riprende dal punto giusto
// (e se il tempo è già scaduto si passa subito al risultato).
const IN_PROGRESS = "crafting-in-progress";
const restore = (): State => {
  try {
    const s = JSON.parse(localStorage.getItem(IN_PROGRESS) ?? "null");
    if ((s?.s === "brewing" && s.talent) || s?.s === "result") return s;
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
      if (state.s === "brewing" || state.s === "result") localStorage.setItem(IN_PROGRESS, JSON.stringify(state));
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
    loadData().then(setData, e => setError(String(e)));
  }, []);

  // pre-carica tutte le immagini così finiscono nella cache offline
  useEffect(() => {
    if (!data) return;
    const urls = [
      ...data.resources.map(r => r.image),
      ...Object.values(data.talents).flatMap(a => [a.image, ...a.recipes.flatMap(r => r.image ?? [])]),
      data.config.stinky.image,
      data.config.failure.image,
    ];
    urls.forEach(u => fetch(u).catch(() => {}));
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
    if (!data || !["welcome", "crafting", "result", "logbook"].includes(state.s)) return;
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

  useNfc(tag => {
    if (!data || confirm || password || state.s === "logbook") return;
    lastActivity.current = Date.now();
    const player = findPlayer(data, tag);
    const r = findResource(data, tag);

    if (state.s === "idle" || state.s === "welcome") {
      if (player) return setState({ s: "welcome", player });
      return notify(r ? "Prima avvicina il tuo cartellino personaggio" : "Cartellino non riconosciuto");
    }
    if (state.s === "crafting" && state.scans.length < 2) {
      if (!r) return notify(player ? "Questo è un cartellino personaggio: avvicina una risorsa" : "Cartellino non riconosciuto");
      if (state.scans.some(x => x.tag === tag)) return notify("Hai già usato questo cartellino");
      setState({ ...state, scans: [...state.scans, { tag, r }] });
    }
  });

  // dopo la seconda risorsa: un attimo per leggerla, poi si accende l'alambicco
  useEffect(() => {
    if (state.s !== "crafting" || state.scans.length < 2 || !data) return;
    const t = setTimeout(
      () =>
        setState({
          ...state,
          s: "brewing",
          start: Date.now(),
          duration: brewingSeconds(data, state.player, state.talent),
        }),
      1800
    );
    return () => clearTimeout(t);
  }, [state, data]);

  const log = (st: Extract<State, { s: "brewing" }>, end: Pick<LogEntry, "outcome" | "result">) =>
    writeLog({
      date: new Date().toISOString(),
      player: { id: st.player.id, name: st.player.name },
      talent: st.talent,
      resources: st.scans.map(x => ({ id: x.r.id, name: x.r.name, tag: x.tag })),
      precision: st.player.precision,
      speed: st.player.speed,
      durationSeconds: Math.round((Date.now() - st.start) / 1000),
      ...end,
    });

  const finish = useCallback(() => {
    if (state.s !== "brewing" || !data) return;
    const [a, b] = state.scans.map(x => x.r.id);
    const { type, outcome } = resolve(data, state.player, state.talent, a, b);
    log(state, { outcome: type, result: type === "failure" ? null : outcome.name });
    setConfirm(false);
    setState({ s: "result", talent: state.talent, type, outcome });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, data]);

  const cancel = () => {
    if (state.s === "brewing") log(state, { outcome: "cancelled", result: null });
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
  const talent = "talent" in state && state.talent ? data.talents[state.talent] : undefined;
  const accent = { "--primary": talent?.color ?? "var(--gold)" } as CSSProperties;

  return (
    <main className="relative h-full" style={accent}>
      <Embers />
      {state.s === "idle" && <Idle onLogbook={() => setPassword(true)} />}
      {state.s === "logbook" && <Logbook data={data} onClose={() => setState(IDLE)} />}
      {state.s === "welcome" && (
        <Welcome
          data={data}
          player={state.player}
          onChoose={a => setState({ s: "crafting", player: state.player, talent: a, scans: [] })}
        />
      )}
      {state.s === "crafting" && (
        <Crafting talent={talent?.name ?? ""} player={state.player.name} resources={state.scans.map(x => x.r)} />
      )}
      {state.s === "brewing" && (
        <Brewing
          talent={talent?.name ?? ""}
          player={state.player.name}
          resources={state.scans.map(x => x.r)}
          start={state.start}
          duration={state.duration}
          precision={state.player.precision}
          chance={successChance(data, state.player)}
          speed={state.player.speed}
          factor={speedFactor(data, state.player)}
          onDone={finish}
        />
      )}
      {state.s === "result" && <Result type={state.type} outcome={state.outcome} onDone={() => setState(IDLE)} />}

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
            : "Sei sicuro di voler annullare la ricetta in corso e tornare alla schermata iniziale?"
        }
        cancelLabel="Resta"
        confirmLabel="Abbandona"
        onClose={() => setConfirm(false)}
        onConfirm={cancel}
      />
    </main>
  );
}
