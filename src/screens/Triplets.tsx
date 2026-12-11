import type { CSSProperties } from "react";
import Button from "../components/Button";
import { Glyph } from "../components/PrincipleBadge";
import type { Principle } from "../lib/data";
import { formatMinutes } from "../lib/data";
import { cn } from "../lib/cn";

// il terzetto = posizioni nella scorta di principi (0, 1, 2… nell'ordine dei gruppi)
export type Triplet = number[];

// colore del terzetto (anello sui principi scelti e sul terzetto; anche nel miscelatore)
export const TRIPLET_COLOR = ["#e6b85c", "#5fd8c4", "#c48bff", "#ff7a9c", "#8fd14f", "#4fa8ff", "#ff9f43", "#f1ebe2"];
const COLOR = TRIPLET_COLOR[0];

// un gruppo della scorta: gli avanzi delle pozioni precedenti oppure un componente
export interface StockGroup {
  label: string;
  image?: string;
  principles: Principle[];
}

interface Props {
  talent: string;
  player: string;
  groups: StockGroup[];
  triplet: Triplet;
  canAddComponent: boolean;
  seconds: number; // durata della preparazione
  onChange: (triplet: Triplet) => void;
  onBack: () => void; // torna ai componenti (nulla va perso; si possono aggiungere componenti)
  onStart: () => void;
}

// Il giocatore sceglie UN terzetto: tre principi qualsiasi della scorta (anche dello
// stesso componente). Gli altri restano nella scorta per la pozione successiva.
// Nessun suggerimento su quali terzetti siano ricette.
const Triplets = ({ talent, player, groups, triplet, canAddComponent, seconds, onChange, onBack, onStart }: Props) => {
  const all = groups.flatMap(g => g.principles);
  const rest = all.length - triplet.length;
  const tap = (i: number) =>
    triplet.includes(i) ? onChange(triplet.filter(x => x !== i)) : triplet.length < 3 && onChange([...triplet, i]);

  let offset = 0;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-8 py-6">
      <div className="flex flex-col items-center gap-1">
        <p className="label">
          {player} · {talent}
        </p>
        <h1 className="title text-5xl">Scegli il terzetto</h1>
      </div>

      {/* scorta, divisa per gruppo */}
      <div className="flex max-w-full flex-wrap items-stretch justify-center gap-4">
        {groups.map((g, gi) => {
          const base = offset;
          offset += g.principles.length;
          return (
            <div key={gi} className="panel flex min-w-[15vw] flex-col items-center gap-3 px-4 py-3">
              <span className="flex items-center gap-2">
                {g.image && <img src={g.image} alt="" className="h-9 w-9" />}
                <span className="text-base font-semibold text-fg/80">{g.label}</span>
              </span>
              <div className="flex max-w-[22vw] flex-wrap justify-center gap-2">
                {g.principles.map((p, j) => {
                  const i = base + j;
                  const on = triplet.includes(i);
                  return (
                    <button
                      key={i}
                      data-i={i}
                      onClick={() => tap(i)}
                      className={cn(
                        "relative flex w-[76px] flex-col items-center gap-1 rounded-2xl border-2 bg-black/25 px-1 py-2 transition active:scale-95",
                        on ? "opacity-60" : "border-white/10"
                      )}
                      style={on ? ({ borderColor: COLOR, boxShadow: `0 0 18px -6px ${COLOR}` } as CSSProperties) : undefined}
                    >
                      <Glyph p={p} className="h-10 w-10" />
                      <span className="text-sm font-bold" style={{ color: p.color }}>
                        {p.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* il terzetto */}
      <div className="flex items-center gap-3 rounded-full border-2 bg-black/30 px-5 py-3" style={{ borderColor: COLOR }}>
        {[0, 1, 2].map(j =>
          triplet[j] != null ? (
            <button key={j} onClick={() => tap(triplet[j])} className="in-pop [--in-d:300ms]" title="Tocca per togliere">
              <Glyph p={all[triplet[j]]} className="h-12 w-12" />
            </button>
          ) : (
            <span key={j} className="h-12 w-12 rounded-full border-2 border-dashed border-white/20" />
          )
        )}
      </div>

      <p className="max-w-3xl text-center text-lg text-muted">
        Tocca tre principi per formare il terzetto: una pozione alla volta.
        {rest > 0 && (
          <>
            {" "}
            <b className="text-fg/90">
              {rest === 1 ? "Il principio che resta non va perso:" : `I ${rest} principi che restano non vanno persi:`}
            </b>{" "}
            dopo la pozione potrai aggiungere risorse per formare altri terzetti, oppure scartarli.
          </>
        )}
      </p>

      <div className="flex items-center gap-4">
        <Button variant="light" className="text-xl" onClick={onBack}>
          ← {canAddComponent ? "Componenti (aggiungine altri)" : "Componenti"}
        </Button>
        <Button className="text-xl" disabled={triplet.length < 3} onClick={onStart}>
          Avvia il miscelatore
        </Button>
        <span className="text-lg text-muted">
          Preparazione: <b className="tabular-nums text-fg">{formatMinutes(seconds)}</b>
        </span>
      </div>
    </div>
  );
};

export default Triplets;
