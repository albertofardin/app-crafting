import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Braci from "./components/Braci";
import ConfirmModal, { PasswordModal } from "./components/Modal";
import {
  caricaDati,
  risolvi,
  tempoPreparazione,
  trovaGiocatore,
  trovaRisorsa,
  type Dati,
  type Esito,
  type Giocatore,
  type Risorsa,
  type TipoEsito,
} from "./lib/data";
import { scriviLog } from "./lib/log";
import { useNfc } from "./lib/useNfc";
import Attesa from "./screens/Attesa";
import Benvenuto from "./screens/Benvenuto";
import Crafting from "./screens/Crafting";
import Preparazione from "./screens/Preparazione";
import Registro from "./screens/Registro";
import Risultato from "./screens/Risultato";

type Scansione = { tag: string; r: Risorsa };
type Stato =
  | { s: "attesa" }
  | { s: "benvenuto"; g: Giocatore }
  | { s: "crafting"; g: Giocatore; azione: string; risorse: Scansione[] }
  | { s: "preparazione"; g: Giocatore; azione: string; risorse: Scansione[]; inizio: number; durata: number }
  | { s: "risultato"; azione?: string; tipo: TipoEsito; esito: Esito }
  | { s: "registro" };

const ATTESA: Stato = { s: "attesa" };

// Preparazione e risultato sopravvivono a un ricaricamento della pagina:
// "inizio" è un orario assoluto, quindi la barra riprende dal punto giusto
// (e se il tempo è già scaduto si passa subito al risultato).
const IN_CORSO = "crafting-in-corso";
const ripristina = (): Stato => {
  try {
    const s = JSON.parse(localStorage.getItem(IN_CORSO) ?? "null");
    if (s?.s === "preparazione" || s?.s === "risultato") return s;
  } catch {
    // salvataggio illeggibile: si riparte dall'attesa
  }
  return ATTESA;
};

export default function App() {
  const [dati, setDati] = useState<Dati>();
  const [errore, setErrore] = useState<string>();
  const [stato, setStato] = useState<Stato>(ripristina);

  useEffect(() => {
    try {
      if (stato.s === "preparazione" || stato.s === "risultato")
        localStorage.setItem(IN_CORSO, JSON.stringify(stato));
      else localStorage.removeItem(IN_CORSO);
    } catch (e) {
      console.error("Stato non salvato", e);
    }
  }, [stato]);
  const [conferma, setConferma] = useState(false);
  const [password, setPassword] = useState(false);
  const [toast, setToast] = useState<{ msg: string; k: number }>();
  const ultimaAttivita = useRef(Date.now());

  useEffect(() => {
    caricaDati().then(setDati, e => setErrore(String(e)));
  }, []);

  // pre-carica tutte le immagini così finiscono nella cache offline
  useEffect(() => {
    if (!dati) return;
    const urls = [
      ...dati.risorse.map(r => r.immagine),
      ...Object.values(dati.azioni).flatMap(a => [a.immagine, ...a.ricette.flatMap(r => r.immagine ?? [])]),
      dati.config.maleodorante.immagine,
      dati.config.fallimento.immagine,
    ];
    urls.forEach(u => fetch(u).catch(() => {}));
  }, [dati]);

  const avviso = (msg: string) => setToast({ msg, k: Date.now() });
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
    ultimaAttivita.current = Date.now();
    if (!dati || !["benvenuto", "crafting", "risultato", "registro"].includes(stato.s)) return;
    const tocco = () => (ultimaAttivita.current = Date.now());
    window.addEventListener("pointerdown", tocco);
    const t = setInterval(() => {
      if (Date.now() - ultimaAttivita.current > dati.config.inattivitaSecondi * 1000) {
        setConferma(false);
        setStato(ATTESA);
      }
    }, 5000);
    return () => {
      window.removeEventListener("pointerdown", tocco);
      clearInterval(t);
    };
  }, [stato, dati]);

  useNfc(tag => {
    if (!dati || conferma || password || stato.s === "registro") return;
    ultimaAttivita.current = Date.now();
    const g = trovaGiocatore(dati, tag);
    const r = trovaRisorsa(dati, tag);

    if (stato.s === "attesa" || stato.s === "benvenuto") {
      if (g) return setStato({ s: "benvenuto", g });
      return avviso(r ? "Prima avvicina il tuo cartellino personaggio" : "Cartellino non riconosciuto");
    }
    if (stato.s === "crafting" && stato.risorse.length < 2) {
      if (!r) return avviso(g ? "Questo è un cartellino personaggio: avvicina una risorsa" : "Cartellino non riconosciuto");
      if (stato.risorse.some(x => x.tag === tag)) return avviso("Hai già usato questo cartellino");
      setStato({ ...stato, risorse: [...stato.risorse, { tag, r }] });
    }
  });

  // dopo la seconda risorsa: un attimo per leggerla, poi si accende l'alambicco
  useEffect(() => {
    if (stato.s !== "crafting" || stato.risorse.length < 2 || !dati) return;
    const t = setTimeout(
      () =>
        setStato({
          ...stato,
          s: "preparazione",
          inizio: Date.now(),
          durata: tempoPreparazione(dati, stato.g),
        }),
      1800
    );
    return () => clearTimeout(t);
  }, [stato, dati]);

  const log = (st: Extract<Stato, { s: "preparazione" }>, esito: VoceEsito) =>
    scriviLog({
      data: new Date().toISOString(),
      giocatore: { id: st.g.id, nome: st.g.nome },
      azione: st.azione,
      risorse: st.risorse.map(x => ({ id: x.r.id, nome: x.r.nome, tag: x.tag })),
      miscelatore: st.g.miscelatore,
      maniVeloci: st.g.maniVeloci,
      durataSecondi: Math.round((Date.now() - st.inizio) / 1000),
      ...esito,
    });

  const fine = useCallback(() => {
    if (stato.s !== "preparazione" || !dati) return;
    const [a, b] = stato.risorse.map(x => x.r.id);
    const { tipo, esito } = risolvi(dati, stato.g, stato.azione, a, b);
    log(stato, { esito: tipo, risultato: tipo === "fallito" ? null : esito.nome });
    setConferma(false);
    setStato({ s: "risultato", azione: stato.azione, tipo, esito });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stato, dati]);

  const annulla = () => {
    if (stato.s === "preparazione") log(stato, { esito: "annullato", risultato: null });
    setConferma(false);
    setStato(ATTESA);
  };

  if (errore)
    return (
      <div className="flex h-full items-center justify-center p-10 text-center text-fail">
        Errore nel caricamento dei dati: {errore}
      </div>
    );
  if (!dati) return null;

  // colore d'accento: quello dell'arte in corso (ricette.json), altrimenti oro
  const arte = "azione" in stato && stato.azione ? dati.azioni[stato.azione] : undefined;
  const accento = { "--primary": arte?.colore ?? "var(--gold)" } as CSSProperties;

  return (
    <main className="relative h-full" style={accento}>
      <Braci />
      {stato.s === "attesa" && <Attesa onRegistro={() => setPassword(true)} />}
      {stato.s === "registro" && <Registro dati={dati} onChiudi={() => setStato(ATTESA)} />}
      {stato.s === "benvenuto" && (
        <Benvenuto dati={dati} g={stato.g} onScegli={azione => setStato({ s: "crafting", g: stato.g, azione, risorse: [] })} />
      )}
      {stato.s === "crafting" && (
        <Crafting arte={arte?.nome ?? ""} giocatore={stato.g.nome} risorse={stato.risorse.map(x => x.r)} />
      )}
      {stato.s === "preparazione" && (
        <Preparazione
          arte={arte?.nome ?? ""}
          giocatore={stato.g.nome}
          risorse={stato.risorse.map(x => x.r)}
          inizio={stato.inizio}
          durata={stato.durata}
          miscelatore={stato.g.miscelatore}
          probabilita={dati.config.probabilitaMiscelatore[stato.g.miscelatore] ?? 100}
          onFine={fine}
        />
      )}
      {stato.s === "risultato" && <Risultato tipo={stato.tipo} esito={stato.esito} onFine={() => setStato(ATTESA)} />}

      {stato.s !== "attesa" && stato.s !== "risultato" && stato.s !== "registro" && (
        <button
          onClick={() => setConferma(true)}
          className="absolute left-5 top-5 z-10 rounded-full border border-white/10 bg-white/5 px-6 py-2.5 text-lg font-semibold text-fg/80 backdrop-blur transition active:scale-95"
        >
          ← Indietro
        </button>
      )}

      {toast && (
        <div
          key={toast.k}
          className="pannello absolute bottom-8 left-1/2 z-10 -translate-x-1/2 rounded-full !border-fail/60 px-8 py-4 text-xl font-semibold text-fail animate-in fade-in slide-in-from-bottom-4"
        >
          {toast.msg}
        </div>
      )}

      {password && (
        <PasswordModal
          open
          password={dati.config.passwordRegistro}
          onClose={() => setPassword(false)}
          onSuccess={() => {
            setPassword(false);
            setStato({ s: "registro" });
          }}
        />
      )}

      <ConfirmModal
        open={conferma}
        title="Abbandonare il laboratorio?"
        text={
          stato.s === "preparazione"
            ? "Il composto sta ancora ribollendo: se te ne vai ora la ricetta andrà perduta, insieme alle risorse."
            : "Sei sicuro di voler annullare la ricetta in corso e tornare alla schermata iniziale?"
        }
        cancelLabel="Resta"
        confirmLabel="Abbandona"
        onClose={() => setConferma(false)}
        onConfirm={annulla}
      />
    </main>
  );
}

type VoceEsito = { esito: TipoEsito | "annullato"; risultato: string | null };
