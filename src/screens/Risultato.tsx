import type { CSSProperties } from "react";
import Btn from "../components/Btn";
import type { Esito, TipoEsito } from "../lib/data";
import { cn } from "../lib/cn";

// il successo tiene il colore dell'arte (ereditato da App); gli altri esiti lo sostituiscono
const STILE: Record<TipoEsito, { etichetta: string; colore?: string }> = {
  successo: { etichetta: "La ricetta è riuscita" },
  maleodorante: { etichetta: "Qualcosa è andato storto…", colore: "var(--toxic)" },
  fallito: { etichetta: "Il miscelatore ha ceduto", colore: "var(--fail)" },
};

const Risultato = ({ tipo, esito, onFine }: { tipo: TipoEsito; esito: Esito; onFine: () => void }) => {
  const { etichetta, colore } = STILE[tipo];
  return (
    <div
      className="flex h-full flex-col items-center justify-center gap-5 px-24 text-center"
      style={colore ? ({ "--primary": colore } as CSSProperties) : undefined}
    >
      <span className="rounded-full border border-primary/50 bg-primary/10 px-5 py-1.5 text-sm font-semibold uppercase tracking-[0.25em] text-primary duration-500 animate-in fade-in slide-in-from-top-4">
        {etichetta}
      </span>

      <div className={cn("relative flex h-[38vh] w-[38vh] items-center justify-center", tipo === "fallito" && "animate-trema")}>
        {tipo === "successo" && (
          // raggi di luce che ruotano dietro al risultato
          <span
            className="absolute -inset-16 rounded-full opacity-60 animate-gira-lento [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, var(--primary) 0deg 6deg, transparent 6deg 24deg)",
            }}
          />
        )}
        <span className="absolute inset-6 rounded-full bg-primary/30 blur-3xl" />
        <div className={cn("relative h-full w-full", tipo === "successo" && "animate-fluttua")}>
          <img
            src={esito.immagine}
            alt=""
            className={cn("h-full w-full duration-1000 animate-in zoom-in-50 fade-in", tipo === "fallito" && "grayscale")}
          />
        </div>
      </div>

      <h1 className="titolo text-6xl duration-700 animate-in fade-in slide-in-from-bottom-4">{esito.nome}</h1>
      <p className="pannello max-w-3xl px-10 py-6 text-2xl leading-relaxed duration-700 animate-in fade-in fill-mode-backwards [animation-delay:300ms]">
        {esito.descrizione}
      </p>
      <Btn className="mt-3 text-xl" onClick={onFine}>
        Torna al laboratorio
      </Btn>
    </div>
  );
};

export default Risultato;
