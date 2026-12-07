import { useEffect, useRef, useState } from "react";
import Mixing from "../components/Mixing";
import { Glyph } from "../components/PrincipleBadge";
import StatBadge from "../components/StatBadge";
import type { Principle } from "../lib/data";
import { speedLabel } from "../lib/data";
import { TRIPLET_COLOR } from "./Triplets";

interface Props {
  talent: string;
  player: string;
  triplets: Principle[][]; // terzetti scelti dal giocatore
  start: number;
  duration: number; // secondi
  speed: number;
  factor: number; // moltiplicatore del tempo dato dalla velocità
  focus: number;
  fail: number; // % che un terzetto giusto vada in cenere
  onDone: () => void;
}

const FADE = "radial-gradient(ellipse 50% 50% at 50% 50%, #000 55%, transparent 100%)";

// Preparazione: si vedono solo i principi dei terzetti che si mescolano
// (non le risorse né gli strumenti), il tempo e le statistiche che contano.
const Brewing = ({ talent, player, triplets, start, duration, speed, factor, focus, fail, onDone }: Props) => {
  const [now, setNow] = useState(Date.now());
  const done = useRef(false);
  const elapsed = Math.min(Math.max((now - start) / 1000, 0), duration);
  const left = Math.ceil(duration - elapsed);
  const p = elapsed / duration;
  const colors = triplets.flat().map(x => x.color);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (elapsed >= duration && !done.current) {
      done.current = true;
      onDone();
    }
  }, [elapsed, duration, onDone]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-24 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="label">
          {talent} · {player}
        </p>
        <h1 className="title text-5xl">In preparazione della ricetta</h1>
      </div>

      {/* al centro le particelle dei principi si scambiano e si mescolano */}
      <div className="relative h-[36vh] w-[60vw]">
        {/* bagliore che cresce con la preparazione (e respira) */}
        <span className="absolute inset-[22%] transition-opacity duration-1000" style={{ opacity: 0.2 + p * 0.5 }}>
          <span className="block h-full w-full rounded-full bg-primary blur-3xl animate-breathe" />
        </span>
        <Mixing
          left={colors.filter((_, i) => i % 2 === 0)}
          right={colors.filter((_, i) => i % 2 === 1)}
          progress={p}
          className="absolute inset-0 h-full w-full"
          // dissolvenza ai bordi: le particelle non si tagliano di netto (prefisso -webkit- per i Safari vecchi)
          style={{ WebkitMaskImage: FADE, maskImage: FADE }}
        />
      </div>
      {/* terzetti nel miscelatore */}
      <div className="flex max-w-[90vw] flex-wrap items-center justify-center gap-3">
        {triplets.map((t, k) => (
          <span
            key={k}
            className="panel flex items-center gap-1.5 rounded-full px-3 py-1.5"
            style={{ borderColor: TRIPLET_COLOR[k % TRIPLET_COLOR.length] }}
          >
            {t.map((x, j) => (
              <Glyph key={j} p={x} className="h-8 w-8" />
            ))}
          </span>
        ))}
      </div>
      {/* barra di caricamento con riflesso che scorre */}
      <div className="w-full max-w-4xl">
        <div className="mb-3 flex items-end justify-between">
          <span className="text-5xl font-extrabold tabular-nums">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
          <span className="text-2xl font-semibold tabular-nums text-primary">
            {Math.floor(p * 100)}%
          </span>
        </div>
        <div className="h-5 rounded-full bg-white/10 p-[3px] shadow-[inset_0_1px_3px_rgb(0_0_0/0.5)]">
          {/* riempimento sfumato, riflesso che scorre e punta luminosa sul fronte */}
          <div
            className="relative h-full overflow-hidden rounded-full bg-[linear-gradient(90deg,rgb(var(--primary)/0.55),rgb(var(--primary)))] shadow-[0_0_18px] shadow-primary/70 transition-[width] duration-300 ease-linear"
            style={{ width: `${Math.max(p * 100, 2)}%` }}
          >
            <span className="absolute inset-y-0 left-0 w-1/4 bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.45),transparent)] animate-sheen" />
            <span className="absolute inset-y-0 right-0 w-6 rounded-full bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.85))]" />
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <StatBadge name="Velocità" level={speed} value={speedLabel(factor)} />
        <StatBadge name="Controllo" level={focus} value={fail ? `${fail}% cenere` : "nessun rischio"} />
      </div>
      <p className="text-muted">
        Non allontanarti dal laboratorio mentre il composto viene preparato.
      </p>
    </div>
  );
};

export default Brewing;
