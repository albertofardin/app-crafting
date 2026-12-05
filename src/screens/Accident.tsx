import type { CSSProperties } from "react";
import Button from "../components/Button";
import type { Accident as AccidentData } from "../lib/data";
import { channels } from "../lib/color";

// Incidente di laboratorio: compare a fine preparazione, prima dei risultati.
// Il giocatore legge la chiamata, poi apre i risultati e ne prende nota.
// Impaginata in orizzontale come il risultato: segnale di pericolo a sinistra, testi a destra.
const Accident = ({ accident, onContinue }: { accident: AccidentData; onContinue: () => void }) => (
  <div
    className="flex h-full items-center justify-center gap-14 px-16 py-8"
    style={{ "--primary": channels("#ff8a3d") } as CSSProperties}
  >
    {/* segnale di pericolo che pulsa */}
    <div className="relative flex h-[40vh] w-[40vh] shrink-0 items-center justify-center animate-shake">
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

    <div className="flex max-h-full min-w-0 max-w-[54vw] flex-col items-start gap-4 overflow-y-auto">
      <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
        Incidente di laboratorio
      </span>
      <h1 className="title text-5xl leading-tight duration-700 animate-in fade-in slide-in-from-bottom-4">{accident.title}</h1>
      <p className="panel px-7 py-4 text-xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]">
        {accident.text}
      </p>
      <div className="flex flex-col items-start gap-2 duration-700 animate-in fade-in zoom-in-95 fill-mode-backwards [animation-delay:700ms]">
        <p className="text-xl text-muted">Dopo aver preso nota dei risultati subisci la chiamata</p>
        <p className="rounded-2xl border-2 border-primary bg-primary/10 px-7 py-3 font-title text-3xl font-bold tracking-wide text-primary shadow-[0_0_50px_-10px] shadow-primary">
          {accident.call}
        </p>
      </div>
      <Button className="text-xl" onClick={onContinue}>
        Vedi risultati
      </Button>
    </div>
  </div>
);

export default Accident;
