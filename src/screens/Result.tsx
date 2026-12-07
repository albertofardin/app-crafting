import type { CSSProperties } from "react";
import Button from "../components/Button";
import type { Accident as AccidentData, OutcomeType, ResultItem } from "../lib/data";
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
    text: "I terzetti senza ricetta daranno sempre un composto maleodorante: per ottenere altro cambia principi.",
  },
};

const Qty = ({ n, className }: { n: number; className?: string }) =>
  n > 1 ? (
    <span className={cn("shrink-0 rounded-full bg-primary px-3 font-body font-extrabold text-bg", className)}>×{n}</span>
  ) : null;

interface Props {
  type: OutcomeType;
  items: ResultItem[];
  accident?: AccidentData; // se presente, si mostra prima dei risultati
  onAccidentRead: () => void;
  onDone: () => void;
}

// Risultato, impaginato in orizzontale per il tablet: a sinistra l'immagine del
// risultato principale, a destra i testi. Con più risultati (altre ricette o
// maleodoranti della stessa miscela) a destra c'è l'elenco, uno per riga.
const Result = ({ type, items, accident, onAccidentRead, onDone }: Props) => {
  if (accident) return <Accident accident={accident} onContinue={onAccidentRead} />;
  const { label, color } = STYLE[type];
  const main = items[0];
  const list = items.length > 1;
  const hints = (["failure", "stinky"] as const).filter(t => items.some(i => i.type === t)).map(t => HINT[t]);
  return (
    <div
      className="flex h-full items-center justify-center gap-14 px-16 py-8"
      style={color ? ({ "--primary": color } as CSSProperties) : undefined}
    >
      {/* immagine */}
      <div className={cn("relative flex h-[46vh] w-[46vh] shrink-0 items-center justify-center", type === "failure" && "animate-shake")}>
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
            className={cn("h-full w-full duration-1000 animate-in zoom-in-50 fade-in", type === "failure" && "grayscale")}
          />
        </div>
      </div>

      {/* testi */}
      <div className="flex max-h-full min-w-0 max-w-[52vw] flex-col items-start gap-4 overflow-y-auto">
        <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
          {label}
        </span>

        {list ? (
          <ul className="flex w-full flex-col gap-3">
            {items.map((it, i) => (
              <li
                key={`${it.type}-${it.outcome.name}`}
                className="panel flex items-center gap-4 px-5 py-3 duration-700 animate-in fade-in slide-in-from-right-8 fill-mode-backwards"
                style={{
                  animationDelay: `${200 + i * 150}ms`,
                  ...(it.type !== "success" ? { "--primary": STYLE[it.type].color } : {}),
                } as CSSProperties}
              >
                <img src={it.outcome.image} alt="" className="h-20 w-20 shrink-0" />
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-3">
                    <span className="title text-2xl leading-tight">{it.outcome.name}</span>
                    <Qty n={it.qty} className="text-lg" />
                  </span>
                  <span className="line-clamp-2 text-lg leading-snug text-fg/80">{it.outcome.description}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <h1 className="flex items-center gap-4 text-5xl leading-tight duration-700 animate-in fade-in slide-in-from-bottom-4">
              <span className="title">{main.outcome.name}</span>
              <Qty n={main.qty} className="text-4xl" />
            </h1>
            <p className="panel px-7 py-4 text-xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]">
              {main.outcome.description}
            </p>
          </>
        )}

        {hints.map(hint => (
          <p
            key={hint.icon}
            className="flex items-center gap-3 rounded-2xl border bg-black/25 px-5 py-3 text-lg font-semibold duration-700 animate-in fade-in fill-mode-backwards [animation-delay:700ms]"
            style={{ color: hint.color, borderColor: hint.color }}
          >
            <span className="text-3xl leading-none">{hint.icon}</span>
            <span>{hint.text}</span>
          </p>
        ))}

        <Button className="text-xl" onClick={onDone}>
          Torna al laboratorio
        </Button>
      </div>
    </div>
  );
};

export default Result;
