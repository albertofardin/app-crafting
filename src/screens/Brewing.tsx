import { useEffect, useRef, useState } from "react";
import Flask from "../components/Flask";
import StatBadge from "../components/StatBadge";
import type { Resource } from "../lib/data";
import { speedLabel } from "../lib/data";

interface Props {
  action: string;
  player: string;
  resources: Resource[];
  start: number;
  duration: number; // secondi
  precision: number;
  chance: number; // % di riuscita data dalla precisione
  speed: number;
  factor: number; // moltiplicatore del tempo dato dalla velocità
  onDone: () => void;
}

const Ingredient = ({ r }: { r: Resource }) => (
  <div className="flex w-56 flex-col items-center gap-2">
    <img src={r.image} alt="" className="h-32 w-32 animate-float" />
    <span className="text-lg font-semibold text-fg/80">{r.name}</span>
  </div>
);

const Brewing = ({ action, player, resources, start, duration, precision, chance, speed, factor, onDone }: Props) => {
  const [now, setNow] = useState(Date.now());
  const done = useRef(false);
  const elapsed = Math.min(Math.max((now - start) / 1000, 0), duration);
  const left = Math.ceil(duration - elapsed);
  const p = elapsed / duration;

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
          {action} · {player}
        </p>
        <h1 className="title text-5xl">In preparazione della ricetta</h1>
      </div>

      <div className="flex items-center gap-6">
        {resources[0] && <Ingredient r={resources[0]} />}
        <span className="text-4xl text-primary/60">→</span>
        <div className="relative">
          <span className="absolute inset-8 rounded-full bg-primary/30 blur-3xl" />
          <Flask progress={p} className="relative h-[34vh] drop-shadow-[0_0_30px_rgb(0_0_0/0.5)]" />
        </div>
        <span className="text-4xl text-primary/60">←</span>
        {resources[1] && <Ingredient r={resources[1]} />}
      </div>
      {/* barra di caricamento con riflesso che scorre */}
      <div className="w-full max-w-4xl">
        <div className="mb-3 flex items-end justify-between">
          <span className="text-5xl font-extrabold tabular-nums">
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
          <span className="text-2xl font-semibold tabular-nums text-primary">{Math.floor(p * 100)}%</span>
        </div>
        <div className="h-5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-primary shadow-[0_0_24px] shadow-primary transition-[width] duration-300 ease-linear"
            style={{ width: `${p * 100}%` }}
          >
            <div className="h-full w-full rounded-full bg-[linear-gradient(115deg,transparent_25%,rgb(255_255_255/0.35)_25%,rgb(255_255_255/0.35)_50%,transparent_50%,transparent_75%,rgb(255_255_255/0.35)_75%)] bg-[length:40px_100%] animate-shimmer" />
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <StatBadge name="Precisione" level={precision} value={`${chance}% riuscita`} />
        <StatBadge name="Velocità" level={speed} value={speedLabel(factor)} />
      </div>
      <p className="text-muted">Non allontanarti dall'alambicco mentre il composto ribolle.</p>
    </div>
  );
};

export default Brewing;
