import { useEffect, useRef, useState } from "react";
import type { Risorsa } from "../lib/data";

interface Props {
  titolo: string;
  risorse: Risorsa[];
  inizio: number;
  durata: number; // secondi
  miscelatore: number;
  maniVeloci: number;
  onFine: () => void;
}

const Preparazione = ({ titolo, risorse, inizio, durata, miscelatore, maniVeloci, onFine }: Props) => {
  const [now, setNow] = useState(Date.now());
  const fatto = useRef(false);
  const trascorso = Math.min((now - inizio) / 1000, durata);
  const restano = Math.ceil(durata - trascorso);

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
    <div className="flex h-full flex-col items-center justify-center gap-8 px-24 text-center">
      <h1 className="titolo text-5xl">In preparazione della ricetta…</h1>
      <p className="font-title text-xl text-muted">{titolo}</p>
      <div className="flex items-center gap-6">
        {risorse.map((r, i) => (
          <div key={i} className="flex items-center gap-6">
            {i > 0 && <span className="font-title text-4xl text-primary/70">+</span>}
            <div className="flex flex-col items-center gap-1">
              <img src={r.immagine} alt="" className="h-28 w-28 animate-pulse" />
              <span className="font-title text-base">{r.nome}</span>
            </div>
          </div>
        ))}
      </div>

      {/* "provetta" che si riempie */}
      <div className="relative h-14 w-full max-w-4xl overflow-hidden rounded-full border-2 border-primary/70 bg-black/50 shadow-[inset_0_0_20px_rgb(0_0_0/0.8)]">
        <div
          className="relative h-full bg-gradient-to-r from-[#5a2a10] via-[#a8601a] to-[#e0a040] transition-[width] duration-300 ease-linear"
          style={{ width: `${(trascorso / durata) * 100}%` }}
        >
          {[15, 40, 65, 85].map((l, i) => (
            <span
              key={l}
              className="absolute bottom-1 h-2 w-2 rounded-full bg-[#ffe0a0] animate-bolle"
              style={{ left: `${l}%`, animationDelay: `${i * 0.6}s` }}
            />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-6 top-2 h-2 rounded-full bg-white/10" />
      </div>
      <div className="flex w-full max-w-4xl justify-between font-title text-xl">
        <span className="flex gap-8">
          <span className="text-primary">Miscelatore lv{miscelatore}</span>
          <span className="text-muted">Mani veloci lv{maniVeloci}</span>
        </span>
        <span className="tabular-nums">
          {Math.floor(restano / 60)}:{String(restano % 60).padStart(2, "0")}
        </span>
      </div>
      <p className="italic text-muted">Non allontanarti dall'alambicco mentre il composto ribolle.</p>
    </div>
  );
};

export default Preparazione;
