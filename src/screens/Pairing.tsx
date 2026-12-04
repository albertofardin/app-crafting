import { useState, type CSSProperties } from "react";
import Button from "../components/Button";
import { Glyph } from "../components/PrincipleBadge";
import type { Principle, Resource, Tool } from "../lib/data";
import { cn } from "../lib/cn";

export type Pair = [number, number]; // indice del principio nel componente A, nel componente B

// colore di ogni coppia (stesso anello sui due principi e nella lista al centro)
const PAIR_COLOR = ["#e6b85c", "#5fd8c4", "#c48bff"];

interface Comp {
  tool: Tool;
  resource: Resource;
  principles: Principle[];
}

interface Props {
  talent: string;
  player: string;
  comps: [Comp, Comp];
  pairs: Pair[];
  onChange: (pairs: Pair[]) => void;
  onBack: () => void; // torna ai componenti (nulla va perso)
  onStart: () => void;
}

// Il giocatore abbina a mano i principi dei due componenti: tocca un principio
// da una parte e uno dall'altra. Ogni principio si usa una volta; quelli senza
// compagno vanno persi. Nessun suggerimento su quali coppie siano ricette.
const Pairing = ({ talent, player, comps, pairs, onChange, onBack, onStart }: Props) => {
  const [sel, setSel] = useState<{ side: 0 | 1; i: number }>();
  const pairOf = (side: 0 | 1, i: number) => pairs.findIndex(p => p[side] === i);
  const max = Math.min(comps[0].principles.length, comps[1].principles.length);
  const unpaired = comps[0].principles.length + comps[1].principles.length - pairs.length * 2;

  const tap = (side: 0 | 1, i: number) => {
    const k = pairOf(side, i);
    if (k >= 0) {
      // toccare un principio già abbinato scioglie la coppia
      onChange(pairs.filter((_, j) => j !== k));
      return setSel(undefined);
    }
    if (!sel || sel.side === side) return setSel(sel?.side === side && sel.i === i ? undefined : { side, i });
    onChange([...pairs, (side === 1 ? [sel.i, i] : [i, sel.i]) as Pair]);
    setSel(undefined);
  };

  const column = (side: 0 | 1) => {
    const c = comps[side];
    return (
      <div className="panel flex w-[30vw] flex-col items-center gap-4 px-6 py-5">
        <p className="label">{side ? "Secondo componente" : "Primo componente"}</p>
        <div className="flex items-center gap-3">
          <img src={c.resource.image} alt="" className="h-16 w-16" />
          <div className="flex flex-col text-left">
            <span className="title text-2xl leading-tight">{c.resource.name}</span>
            <span className="flex items-center gap-1.5 text-sm uppercase tracking-[0.2em]" style={{ color: c.tool.color }}>
              <img src={c.tool.image} alt="" className="h-6 w-6" />
              {c.tool.verb}
            </span>
          </div>
        </div>
        <div className="flex w-full flex-1 flex-col justify-center gap-3">
          {c.principles.map((p, i) => {
            const k = pairOf(side, i);
            const selected = sel?.side === side && sel.i === i;
            const color = k >= 0 ? PAIR_COLOR[k % PAIR_COLOR.length] : undefined;
            return (
              <button
                key={i}
                data-side={side}
                data-i={i}
                onClick={() => tap(side, i)}
                className={cn(
                  "flex items-center gap-4 rounded-2xl border-2 bg-black/25 px-5 py-3 text-left transition active:scale-[0.97]",
                  side && "flex-row-reverse text-right",
                  selected ? "border-primary bg-primary/15 shadow-[0_0_30px_-6px] shadow-primary" : k >= 0 ? "" : "border-white/10"
                )}
                style={color ? ({ borderColor: color, boxShadow: `0 0 24px -8px ${color}` } as CSSProperties) : undefined}
              >
                <span
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border bg-black/40"
                  style={{ borderColor: `${p.color}90`, boxShadow: `0 0 18px -4px ${p.color}` }}
                >
                  <Glyph p={p} className="h-10 w-10" />
                </span>
                <span className="flex-1 text-2xl font-bold" style={{ color: p.color }}>
                  {p.name}
                </span>
                {k >= 0 && (
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-extrabold text-bg"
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
  };

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 py-6">
      <div className="flex flex-col items-center gap-1">
        <p className="label">
          {player} · {talent}
        </p>
        <h1 className="title text-5xl">Abbina i principi</h1>
      </div>

      <div className="flex h-[62vh] items-stretch gap-6">
        {column(0)}

        {/* al centro: le coppie formate e quelle ancora possibili */}
        <div className="flex w-[22vw] flex-col items-center justify-center gap-3">
          {Array.from({ length: max }, (_, k) => {
            const pr = pairs[k];
            const color = PAIR_COLOR[k % PAIR_COLOR.length];
            return pr ? (
              <button
                key={k}
                onClick={() => onChange(pairs.filter((_, j) => j !== k))}
                className="flex w-full items-center justify-center gap-3 rounded-full border-2 bg-black/30 px-4 py-2.5 duration-300 animate-in zoom-in-90"
                style={{ borderColor: color }}
                title="Tocca per sciogliere la coppia"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold text-bg" style={{ background: color }}>
                  {k + 1}
                </span>
                <Glyph p={comps[0].principles[pr[0]]} className="h-9 w-9" />
                <span className="text-xl text-muted">×</span>
                <Glyph p={comps[1].principles[pr[1]]} className="h-9 w-9" />
              </button>
            ) : (
              <span key={k} className="flex w-full items-center justify-center rounded-full border-2 border-dashed border-white/15 py-3 text-muted/60">
                coppia {k + 1}
              </span>
            );
          })}
          <p className="mt-2 text-center text-muted">
            Tocca un principio da una parte e uno dall'altra per unirli. Tocca una coppia per scioglierla.
          </p>
        </div>

        {column(1)}
      </div>

      <div className="flex h-20 flex-col items-center justify-center gap-2">
        {pairs.length === 0 ? (
          <p className="text-lg text-muted">Forma almeno una coppia per avviare il miscelatore.</p>
        ) : unpaired > 0 ? (
          <p className={cn("text-lg font-semibold", pairs.length < max ? "text-[#ff8a3d]" : "text-muted")}>
            ⚠ {unpaired === 1 ? "Un principio non è abbinato e andrà perduto" : `${unpaired} principi non sono abbinati e andranno perduti`}
            {pairs.length < max && ` (puoi formare ancora ${max - pairs.length === 1 ? "una coppia" : `${max - pairs.length} coppie`})`}.
          </p>
        ) : null}
        <div className="flex gap-4">
          <Button variant="light" className="text-xl" onClick={onBack}>
            ← Componenti
          </Button>
          <Button className="text-xl" disabled={!pairs.length} onClick={onStart}>
            Avvia il miscelatore
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Pairing;
