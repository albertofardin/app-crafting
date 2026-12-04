import type { CSSProperties } from "react";
import Button from "../components/Button";
import type { Accident as AccidentData } from "../lib/data";

// Incidente di laboratorio: compare a fine preparazione, prima dei risultati.
// Il giocatore legge la chiamata, poi apre i risultati e ne prende nota.
const Accident = ({ accident, onContinue }: { accident: AccidentData; onContinue: () => void }) => (
  <div
    className="flex h-full flex-col items-center justify-center gap-6 px-24 text-center"
    style={{ "--primary": "#ff8a3d" } as CSSProperties}
  >
    <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
      Incidente di laboratorio
    </span>

    {/* segnale di pericolo che pulsa */}
    <div className="relative flex h-[22vh] w-[22vh] items-center justify-center animate-shake">
      <span className="absolute inset-0 rounded-full bg-primary/25 blur-3xl animate-breathe" />
      <svg viewBox="0 0 100 100" className="relative h-full w-full drop-shadow-[0_0_24px_rgb(255_138_61/0.7)]">
        <path
          d="M50 8 L94 88 H6 Z"
          fill="rgb(255 138 61 / 0.12)"
          stroke="#ff8a3d"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path d="M50 36 V62" stroke="#ff8a3d" strokeWidth="8" strokeLinecap="round" />
        <circle cx="50" cy="75" r="4.5" fill="#ff8a3d" />
      </svg>
    </div>

    <h1 className="title text-6xl duration-700 animate-in fade-in slide-in-from-bottom-4">{accident.title}</h1>
    <p className="panel max-w-3xl px-10 py-5 text-2xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]">
      {accident.text}
    </p>

    <div className="flex flex-col items-center gap-3 duration-700 animate-in fade-in zoom-in-95 fill-mode-backwards [animation-delay:700ms]">
      <p className="text-xl text-muted">Dopo aver preso nota dei risultati subisci la chiamata</p>
      <p className="rounded-2xl border-2 border-primary bg-primary/10 px-10 py-4 font-title text-5xl font-bold tracking-wide text-primary shadow-[0_0_50px_-10px] shadow-primary">
        {accident.call}
      </p>
    </div>

    <Button className="mt-2 text-xl" onClick={onContinue}>
      Vedi risultati
    </Button>
  </div>
);

export default Accident;
