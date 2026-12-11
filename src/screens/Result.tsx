import type { CSSProperties } from "react";
import Button from "../components/Button";
import { Glyph, groupPrinciples } from "../components/PrincipleBadge";
import type { Accident as AccidentData, OutcomeType, Principle, ResultItem } from "../lib/data";
import Accident from "./Accident";
import { cn } from "../lib/cn";

// il successo tiene il colore del talento (ereditato da App); gli altri esiti lo sostituiscono
const STYLE: Record<OutcomeType, { label: string; color?: string }> = {
  success: { label: "La ricetta è riuscita" },
  stinky: { label: "Qualcosa è andato storto…", color: "var(--toxic)" },
  failure: { label: "La mano ti ha tradito", color: "var(--fail)" },
};

// cosa fare dopo: la cenere si può ritentare, il maleodorante no
const HINT = {
  failure: {
    icon: "↻",
    color: "rgb(var(--fail))",
    text: "Il terzetto era giusto ma è andato in cenere: con gli stessi principi puoi ritentare.",
  },
  stinky: {
    icon: "⊘",
    color: "rgb(var(--toxic))",
    text: "Questo terzetto non è una ricetta: darà sempre un composto maleodorante. Per ottenere altro cambia principi.",
  },
};

// fila di principi: il terzetto usato oppure gli avanzi (raggruppati, ×N)
const Row = ({ label, ps, empty }: { label: string; ps: Principle[]; empty?: string }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="label mr-1">{label}</span>
    {ps.length ? (
      groupPrinciples(ps).map(({ p, qty }) => (
        <span key={p.id} className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 py-1 pl-1.5 pr-3">
          <Glyph p={p} className="h-7 w-7" />
          <span className="font-semibold" style={{ color: p.color }}>
            {p.name}
          </span>
          {qty > 1 && <span className="font-extrabold text-fg/80">×{qty}</span>}
        </span>
      ))
    ) : (
      <span className="text-muted">{empty}</span>
    )}
  </div>
);

interface Props {
  type: OutcomeType;
  items: ResultItem[];
  accident?: AccidentData; // se presente, si mostra prima del risultato
  triplet: Principle[]; // principi usati
  rest: Principle[]; // principi avanzati
  onAccidentRead: () => void;
  onAnother: () => void; // altra pozione con gli avanzi
  onAddResources: () => void; // altre risorse, poi un'altra pozione
  onLeave: () => void; // scarta gli avanzi ed esce
}

// Risultato di una pozione, impaginato in orizzontale per il tablet: a sinistra
// l'immagine, a destra il nome, i principi usati, quelli avanzati e cosa fare dopo.
const Result = ({ type, items, accident, triplet, rest, onAccidentRead, onAnother, onAddResources, onLeave }: Props) => {
  if (accident) return <Accident accident={accident} onContinue={onAccidentRead} />;
  const { label, color } = STYLE[type];
  const main = items[0];
  const hint = type === "success" ? undefined : HINT[type];
  return (
    <div
      className="flex h-full items-center justify-center gap-12 px-14 py-6"
      style={color ? ({ "--primary": color } as CSSProperties) : undefined}
    >
      {/* immagine */}
      <div className={cn("relative flex h-[36vh] w-[36vh] shrink-0 items-center justify-center", type === "failure" && "animate-shake")}>
        {type === "success" && (
          // raggi di luce che ruotano dietro al risultato
          <span
            className="absolute -inset-16 rounded-full opacity-60 animate-spin-slow"
            style={{
              background: "repeating-conic-gradient(from 0deg, rgb(var(--primary)) 0deg 6deg, transparent 6deg 24deg)",
              WebkitMaskImage: "radial-gradient(circle, #000 30%, transparent 70%)", // -webkit- per i Safari vecchi
              maskImage: "radial-gradient(circle, #000 30%, transparent 70%)",
            }}
          />
        )}
        <span className="absolute inset-8 rounded-full bg-primary/30 blur-3xl" />
        <div className={cn("relative h-full w-full", type === "success" && "animate-float")}>
          <img
            src={main.outcome.image}
            alt=""
            className={cn("h-full w-full in-zoom [--in-d:1s]", type === "failure" && "grayscale")}
          />
        </div>
      </div>

      {/* testi */}
      <div className="flex max-h-full min-w-0 max-w-[54vw] flex-col items-start gap-3 overflow-y-auto">
        <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary in-down">
          {label}
        </span>
        <h1 className="title text-4xl leading-tight in-up [--in-d:700ms]">{main.outcome.name}</h1>
        <p className="panel px-6 py-3 text-lg leading-snug in-fade [--in-d:700ms] [animation-delay:300ms]">
          {main.outcome.description}
        </p>

        {hint && (
          <p
            className="flex items-center gap-3 rounded-2xl border bg-black/25 px-5 py-2 text-base font-semibold in-fade [--in-d:700ms] [animation-delay:500ms]"
            style={{ color: hint.color, borderColor: hint.color }}
          >
            <span className="text-3xl leading-none">{hint.icon}</span>
            <span>{hint.text}</span>
          </p>
        )}

        <div className="flex flex-col gap-2 in-fade [--in-d:700ms] [animation-delay:700ms]">
          <Row label="Principi usati" ps={triplet} />
          <Row label="Ancora disponibili" ps={rest} empty="nessuno" />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 [&>button]:px-6 [&>button]:py-2.5 [&>button]:text-lg">
          {rest.length >= 3 && (
            <Button onClick={onAnother}>
              Prepara un'altra pozione
            </Button>
          )}
          <Button variant={rest.length >= 3 ? "light" : "bold"} onClick={onAddResources}>
            {rest.length ? "Aggiungi risorse" : "Continua con altre risorse"}
          </Button>
          <Button variant={rest.length ? "danger" : "light"} onClick={onLeave}>
            {rest.length ? "Scarta e torna alla scheda" : "Torna alla scheda"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Result;
