import type { CSSProperties } from "react";
import Button from "../components/Button";
import { Glyph } from "../components/PrincipleBadge";
import type { Principle, Resource } from "../lib/data";
import { formatMinutes } from "../lib/data";
import { cn } from "../lib/cn";

// un terzetto = posizioni nella scorta di principi (0, 1, 2… nell'ordine dei componenti)
export type Triplet = number[];

// colore di ogni terzetto (stesso anello sui principi usati e sul terzetto)
export const TRIPLET_COLOR = ["#e6b85c", "#5fd8c4", "#c48bff", "#ff7a9c", "#8fd14f", "#4fa8ff", "#ff9f43", "#f1ebe2"];

interface Props {
  talent: string;
  player: string;
  groups: { resource: Resource; principles: Principle[] }[]; // la scorta, divisa per componente
  triplets: Triplet[];
  canAddComponent: boolean;
  seconds: (n: number) => number; // durata della preparazione con n terzetti
  onChange: (triplets: Triplet[]) => void;
  onBack: () => void; // torna ai componenti (nulla va perso; si possono aggiungere componenti)
  onStart: () => void;
}

// Il giocatore compone a mano i terzetti: tocca tre principi qualsiasi della
// scorta (anche dello stesso componente). Ogni principio si usa una volta;
// quelli avanzati vanno persi. Nessun suggerimento su quali terzetti siano ricette.
const Triplets = ({ talent, player, groups, triplets, canAddComponent, seconds, onChange, onBack, onStart }: Props) => {
  const all = groups.flatMap(g => g.principles);
  const max = Math.floor(all.length / 3);
  const tripletOf = (i: number) => triplets.findIndex(t => t.includes(i));
  const complete = triplets.filter(t => t.length === 3).length;
  const open = triplets.findIndex(t => t.length < 3);
  const free = all.length - triplets.reduce((n, t) => n + t.length, 0);

  const tap = (i: number) => {
    const k = tripletOf(i);
    if (k >= 0) {
      // toccare un principio già usato lo toglie dal suo terzetto
      const t = triplets[k].filter(x => x !== i);
      return onChange(t.length ? triplets.map((x, j) => (j === k ? t : x)) : triplets.filter((_, j) => j !== k));
    }
    if (open >= 0) return onChange(triplets.map((t, j) => (j === open ? [...t, i] : t)));
    if (free >= 3) onChange([...triplets, [i]]);
  };

  let offset = 0;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-8 py-6">
      <div className="flex flex-col items-center gap-1">
        <p className="label">
          {player} · {talent}
        </p>
        <h1 className="title text-5xl">Componi i terzetti</h1>
      </div>

      {/* scorta, divisa per componente */}
      <div className="flex max-w-full items-stretch justify-center gap-4">
        {groups.map((g, gi) => {
          const base = offset;
          offset += g.principles.length;
          return (
            <div key={gi} className="panel flex min-w-[15vw] flex-col items-center gap-3 px-4 py-3">
              <span className="flex items-center gap-2">
                <img src={g.resource.image} alt="" className="h-9 w-9" />
                <span className="text-base font-semibold text-fg/80">{g.resource.name}</span>
              </span>
              <div className="flex max-w-[22vw] flex-wrap justify-center gap-2">
                {g.principles.map((p, j) => {
                  const i = base + j;
                  const k = tripletOf(i);
                  const color = k >= 0 ? TRIPLET_COLOR[k % TRIPLET_COLOR.length] : undefined;
                  return (
                    <button
                      key={i}
                      data-i={i}
                      onClick={() => tap(i)}
                      className={cn(
                        "relative flex w-[76px] flex-col items-center gap-1 rounded-2xl border-2 bg-black/25 px-1 py-2 transition active:scale-95",
                        k >= 0 ? "opacity-60" : "border-white/10"
                      )}
                      style={color ? ({ borderColor: color, boxShadow: `0 0 18px -6px ${color}` } as CSSProperties) : undefined}
                    >
                      <Glyph p={p} className="h-10 w-10" />
                      <span className="text-sm font-bold" style={{ color: p.color }}>
                        {p.name}
                      </span>
                      {k >= 0 && (
                        <span
                          className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold text-bg"
                          style={{ background: color }}
                        >
                          {k + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* terzetti formati e ancora possibili */}
      <div className="flex max-w-[92vw] flex-wrap items-center justify-center gap-3">
        {Array.from({ length: Math.max(max, triplets.length) }, (_, k) => {
          const t = triplets[k];
          const color = TRIPLET_COLOR[k % TRIPLET_COLOR.length];
          return t ? (
            <button
              key={k}
              onClick={() => onChange(triplets.filter((_, j) => j !== k))}
              className={cn(
                "flex items-center gap-2 rounded-full border-2 bg-black/30 px-3 py-2 duration-300 animate-in zoom-in-90",
                t.length < 3 && "border-dashed"
              )}
              style={{ borderColor: color }}
              title="Tocca per sciogliere il terzetto"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold text-bg" style={{ background: color }}>
                {k + 1}
              </span>
              {[0, 1, 2].map(j =>
                t[j] != null ? (
                  <Glyph key={j} p={all[t[j]]} className="h-9 w-9" />
                ) : (
                  <span key={j} className="h-9 w-9 rounded-full border-2 border-dashed border-white/20" />
                )
              )}
            </button>
          ) : (
            <span
              key={k}
              className="flex items-center gap-2 rounded-full border-2 border-dashed border-white/15 px-5 py-3.5 text-muted/60"
            >
              terzetto {k + 1}
            </span>
          );
        })}
      </div>

      <p className="text-center text-muted">
        Tocca tre principi per formare un terzetto. Tocca un principio usato per toglierlo, un terzetto per scioglierlo.
      </p>

      <div className="flex flex-col items-center gap-2">
        {open >= 0 ? (
          <p className="text-lg font-semibold text-[#ff8a3d]">Completa il terzetto {open + 1} o scioglilo per avviare il miscelatore.</p>
        ) : complete === 0 ? (
          <p className="text-lg text-muted">Forma almeno un terzetto per avviare il miscelatore.</p>
        ) : free > 0 ? (
          <p className={cn("text-lg font-semibold", free >= 3 ? "text-[#ff8a3d]" : "text-muted")}>
            ⚠ {free === 1 ? "Un principio non è usato e andrà perduto" : `${free} principi non sono usati e andranno perduti`}
            {free >= 3 && " (puoi formare ancora un terzetto)"}.
          </p>
        ) : null}
        <div className="flex items-center gap-4">
          <Button variant="light" className="text-xl" onClick={onBack}>
            ← {canAddComponent ? "Componenti (aggiungine altri)" : "Componenti"}
          </Button>
          <Button className="text-xl" disabled={!complete || open >= 0} onClick={onStart}>
            Avvia il miscelatore
          </Button>
          {complete > 0 && (
            <span className="text-lg text-muted">
              Preparazione: <b className="tabular-nums text-fg">{formatMinutes(seconds(complete))}</b>
              {complete > 1 && ` (${complete} terzetti)`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default Triplets;
