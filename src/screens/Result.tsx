import type { CSSProperties } from "react";
import Button from "../components/Button";
import type { Outcome, OutcomeType } from "../lib/data";
import { cn } from "../lib/cn";

// il successo tiene il colore dell'arte (ereditato da App); gli altri esiti lo sostituiscono
const STYLE: Record<OutcomeType, { label: string; color?: string }> = {
  success: { label: "La ricetta è riuscita" },
  stinky: { label: "Qualcosa è andato storto…", color: "var(--toxic)" },
  failure: { label: "La mano ti ha tradito", color: "var(--fail)" },
};

const Result = ({ type, outcome, onDone }: { type: OutcomeType; outcome: Outcome; onDone: () => void }) => {
  const { label, color } = STYLE[type];
  return (
    <div
      className="flex h-full flex-col items-center justify-center gap-5 px-24 text-center"
      style={color ? ({ "--primary": color } as CSSProperties) : undefined}
    >
      <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
        {label}
      </span>

      <div className={cn("relative flex h-[38vh] w-[38vh] items-center justify-center", type === "failure" && "animate-shake")}>
        {type === "success" && (
          // raggi di luce che ruotano dietro al risultato
          <span
            className="absolute -inset-16 rounded-full opacity-60 animate-spin-slow [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, var(--primary) 0deg 6deg, transparent 6deg 24deg)",
            }}
          />
        )}
        <span className="absolute inset-6 rounded-full bg-primary/30 blur-3xl" />
        <div className={cn("relative h-full w-full", type === "success" && "animate-float")}>
          <img
            src={outcome.image}
            alt=""
            className={cn("h-full w-full duration-1000 animate-in zoom-in-50 fade-in", type === "failure" && "grayscale")}
          />
        </div>
      </div>

      <h1 className="title text-6xl duration-700 animate-in fade-in slide-in-from-bottom-4">{outcome.name}</h1>
      <p className="panel max-w-3xl px-10 py-6 text-2xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]">
        {outcome.description}
      </p>
      <Button className="mt-3 text-xl" onClick={onDone}>
        Torna al laboratorio
      </Button>
    </div>
  );
};

export default Result;
