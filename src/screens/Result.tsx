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

// cosa fare dopo: il fallimento si può ritentare, il maleodorante no
const HINT = {
  failure: {
    icon: "↻",
    color: "var(--fail)",
    text: "Puoi ritentare: con nuove copie delle stesse risorse, lavorate con gli stessi strumenti, la ricetta può riuscire.",
  },
  stinky: {
    icon: "⊘",
    color: "var(--toxic)",
    text: "Le coppie di principi senza ricetta daranno sempre un composto maleodorante: per ottenere altro cambia risorse o strumenti.",
  },
};

const Qty = ({ n, className }: { n: number; className?: string }) =>
  n > 1 ? (
    <span className={cn("rounded-full bg-primary px-3 font-body font-extrabold text-bg", className)}>×{n}</span>
  ) : null;

// Risultato: la riga principale in grande, le altre (altre ricette o
// maleodoranti della stessa miscela) in riquadri più piccoli sotto.
interface Props {
  type: OutcomeType;
  items: ResultItem[];
  accident?: AccidentData; // se presente, si mostra prima dei risultati
  onAccidentRead: () => void;
  onDone: () => void;
}

const Result = ({ type, items, accident, onAccidentRead, onDone }: Props) => {
  if (accident) return <Accident accident={accident} onContinue={onAccidentRead} />;
  const { label, color } = STYLE[type];
  const [main, ...rest] = items;
  const compact = rest.length > 0;
  const hint = type === "failure" ? HINT.failure : items.some(i => i.type === "stinky") ? HINT.stinky : undefined;
  return (
    <div
      className={cn("flex h-full flex-col items-center justify-center px-24 text-center", compact ? "gap-3" : "gap-5")}
      style={color ? ({ "--primary": color } as CSSProperties) : undefined}
    >
      <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
        {label}
      </span>

      <div
        className={cn(
          "relative flex items-center justify-center",
          compact ? "h-[24vh] w-[24vh]" : "h-[38vh] w-[38vh]",
          type === "failure" && "animate-shake"
        )}
      >
        {type === "success" && (
          // raggi di luce che ruotano dietro al risultato
          <span
            className="absolute -inset-16 rounded-full opacity-60 animate-spin-slow [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]"
            style={{ background: "repeating-conic-gradient(from 0deg, var(--primary) 0deg 6deg, transparent 6deg 24deg)" }}
          />
        )}
        <span className="absolute inset-6 rounded-full bg-primary/30 blur-3xl" />
        <div className={cn("relative h-full w-full", type === "success" && "animate-float")}>
          <img
            src={main.outcome.image}
            alt=""
            className={cn("h-full w-full duration-1000 animate-in zoom-in-50 fade-in", type === "failure" && "grayscale")}
          />
        </div>
      </div>

      <h1
        className={cn(
          "flex items-center gap-4 duration-700 animate-in fade-in slide-in-from-bottom-4",
          compact ? "text-5xl" : "text-6xl"
        )}
      >
        <span className="title">{main.outcome.name}</span>
        <Qty n={main.qty} className="text-4xl" />
      </h1>
      <p
        className={cn(
          "panel max-w-3xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]",
          compact ? "px-8 py-4 text-xl" : "px-10 py-6 text-2xl"
        )}
      >
        {main.outcome.description}
      </p>

      {compact && (
        <div className="flex gap-4">
          {rest.map((it, i) => (
            <div
              key={it.outcome.name}
              className="panel flex w-[38vw] items-center gap-4 px-5 py-3 text-left duration-700 animate-in fade-in slide-in-from-bottom-4 fill-mode-backwards"
              style={{
                animationDelay: `${500 + i * 150}ms`,
                ...(it.type === "stinky" ? { "--primary": "var(--toxic)" } : {}),
              } as CSSProperties}
            >
              <img src={it.outcome.image} alt="" className="h-16 w-16 shrink-0" />
              <div className="flex flex-col gap-0.5">
                <span className="flex items-center gap-2 text-xl font-bold text-primary">
                  <span>+ {it.outcome.name}</span>
                  <Qty n={it.qty} className="text-base" />
                </span>
                <span className="line-clamp-2 text-base text-fg/75">{it.outcome.description}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {hint && (
        <p
          className="flex max-w-3xl items-center gap-3 rounded-2xl border bg-black/25 px-6 py-3 text-left text-lg font-semibold duration-700 animate-in fade-in fill-mode-backwards [animation-delay:700ms]"
          style={{ color: hint.color, borderColor: hint.color }}
        >
          <span className="text-3xl leading-none">{hint.icon}</span>
          <span>{hint.text}</span>
        </p>
      )}

      <Button className="mt-2 text-xl" onClick={onDone}>
        Torna al laboratorio
      </Button>
    </div>
  );
};

export default Result;
