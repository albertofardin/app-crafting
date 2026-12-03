import { useEffect, useRef, useState } from "react";
import Ampolla from "../components/Ampolla";
import Livello from "../components/Livello";
import type { Risorsa } from "../lib/data";

interface Props {
  arte: string;
  giocatore: string;
  risorse: Risorsa[];
  inizio: number;
  durata: number; // secondi
  miscelatore: number;
  probabilita: number; // % di riuscita del miscelatore
  onFine: () => void;
}

const Ingrediente = ({ r }: { r: Risorsa }) => (
  <div className="flex w-56 flex-col items-center gap-2">
    <img src={r.immagine} alt="" className="h-32 w-32 animate-fluttua" />
    <span className="text-lg font-semibold text-fg/80">{r.nome}</span>
  </div>
);

const Preparazione = ({ arte, giocatore, risorse, inizio, durata, miscelatore, probabilita, onFine }: Props) => {
  const [now, setNow] = useState(Date.now());
  const fatto = useRef(false);
  const trascorso = Math.min(Math.max((now - inizio) / 1000, 0), durata);
  const restano = Math.ceil(durata - trascorso);
  const p = trascorso / durata;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (trascorso >= durata && !fatto.current) {
      fatto.current = true;
      onFine();
    }
  }, [trascorso, durata, onFine]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-24 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="etichetta">
          {arte} · {giocatore}
        </p>
        <h1 className="titolo text-5xl">In preparazione della ricetta</h1>
      </div>

      <div className="flex items-center gap-6">
        {risorse[0] && <Ingrediente r={risorse[0]} />}
        <span className="text-4xl text-primary/60">→</span>
        <div className="relative">
          <span className="absolute inset-8 rounded-full bg-primary/30 blur-3xl" />
          <Ampolla progresso={p} className="relative h-[34vh] drop-shadow-[0_0_30px_rgb(0_0_0/0.5)]" />
        </div>
        <span className="text-4xl text-primary/60">←</span>
        {risorse[1] && <Ingrediente r={risorse[1]} />}
      </div>

      {/* barra di caricamento con riflesso che scorre */}
      <div className="w-full max-w-4xl">
        <div className="mb-3 flex items-end justify-between">
          <span className="text-5xl font-extrabold tabular-nums">
            {Math.floor(restano / 60)}:{String(restano % 60).padStart(2, "0")}
          </span>
          <span className="text-2xl font-semibold tabular-nums text-primary">{Math.floor(p * 100)}%</span>
        </div>
        <div className="h-5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-primary shadow-[0_0_24px] shadow-primary transition-[width] duration-300 ease-linear"
            style={{ width: `${p * 100}%` }}
          >
            <div className="h-full w-full rounded-full bg-[linear-gradient(115deg,transparent_25%,rgb(255_255_255/0.35)_25%,rgb(255_255_255/0.35)_50%,transparent_50%,transparent_75%,rgb(255_255_255/0.35)_75%)] bg-[length:40px_100%] animate-luccica" />
          </div>
        </div>
      </div>

      <Livello nome="Miscelatore" lv={miscelatore} valore={`lv${miscelatore} · ${probabilita}% riuscita`} />
      <p className="text-muted">Non allontanarti dall'alambicco mentre il composto ribolle.</p>
    </div>
  );
};

export default Preparazione;
