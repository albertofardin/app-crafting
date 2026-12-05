import { useEffect, useRef, useState } from "react";
import Mixing from "../components/Mixing";
import { Glyph } from "../components/PrincipleBadge";
import StatBadge from "../components/StatBadge";
import type { Principle, Resource, Tool } from "../lib/data";
import { speedLabel } from "../lib/data";

interface Props {
  talent: string;
  player: string;
  components: { tool: Tool; resource: Resource; principles: Principle[] }[];
  pairs: [Principle, Principle][]; // coppie scelte dal giocatore
  start: number;
  duration: number; // secondi
  precision: number;
  chance: number; // % di riuscita data dalla precisione
  speed: number;
  factor: number; // moltiplicatore del tempo dato dalla velocità
  onDone: () => void;
}

// risorsa lavorata: immagine, strumento usato e principi estratti
const Ingredient = ({ c }: { c: Props["components"][number] }) => (
  <div className="flex w-60 flex-col items-center gap-2">
    <div className="relative">
      <img src={c.resource.image} alt="" className="h-28 w-28 animate-float" />
      <img
        src={c.tool.image}
        alt=""
        className="absolute -bottom-1 -right-6 h-12 w-12"
      />
    </div>
    <span className="text-lg font-semibold text-fg/80">{c.resource.name}</span>
    <span className="flex gap-1.5">
      {c.principles.map((p, i) => (
        <Glyph key={i} p={p} className="h-6 w-6" />
      ))}
    </span>
  </div>
);

const Brewing = ({
  talent,
  player,
  components,
  pairs,
  start,
  duration,
  precision,
  chance,
  speed,
  factor,
  onDone,
}: Props) => {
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
          {talent} · {player}
        </p>
        <h1 className="title text-5xl">In preparazione della ricetta</h1>
      </div>

      <div className="flex items-center gap-2">
        {components[0] && <Ingredient c={components[0]} />}
        {/* al centro le particelle dei principi si scambiano e si mescolano */}
        <div className="relative h-[34vh] w-[40vw]">
          {/* bagliore che cresce con la preparazione (e respira) */}
          <span
            className="absolute inset-[22%] transition-opacity duration-1000"
            style={{ opacity: 0.2 + p * 0.5 }}
          >
            <span className="block h-full w-full rounded-full bg-primary blur-3xl animate-breathe" />
          </span>
          <Mixing
            left={components[0]?.principles.map((x) => x.color) ?? []}
            right={components[1]?.principles.map((x) => x.color) ?? []}
            progress={p}
            className="absolute inset-0 h-full w-full"
          />
        </div>
        {components[1] && <Ingredient c={components[1]} />}
      </div>
      {/* coppie scelte nel miscelatore */}
      <div className="flex items-center gap-3">
        {pairs.map(([a, b], i) => (
          <span
            key={i}
            className="panel flex items-center gap-2 rounded-full px-4 py-1.5"
          >
            <Glyph p={a} className="h-7 w-7" />
            <span className="text-muted">×</span>
            <Glyph p={b} className="h-7 w-7" />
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
        <StatBadge
          name="Precisione"
          level={precision}
          value={`${chance}% riuscita`}
        />
        <StatBadge name="Velocità" level={speed} value={speedLabel(factor)} />
      </div>
      <p className="text-muted">
        Non allontanarti dal laboratorio mentre il composto viene preparato.
      </p>
    </div>
  );
};

export default Brewing;
