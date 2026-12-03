import Btn from "../components/Btn";
import type { Esito, TipoEsito } from "../lib/data";
import { cn } from "../lib/cn";

const ETICHETTA: Record<TipoEsito, string> = {
  successo: "La ricetta è riuscita",
  maleodorante: "Qualcosa è andato storto…",
  fallito: "Il miscelatore ha ceduto",
};

const Risultato = ({ tipo, esito, onFine }: { tipo: TipoEsito; esito: Esito; onFine: () => void }) => (
  <div className="flex h-full flex-col items-center justify-center gap-6 px-24 text-center duration-700 animate-in fade-in zoom-in-95">
    <p
      className={cn(
        "font-title text-xl uppercase tracking-[0.3em]",
        { successo: "text-succ", maleodorante: "text-toxic", fallito: "text-fail" }[tipo]
      )}
    >
      {ETICHETTA[tipo]}
    </p>
    <img src={esito.immagine} alt="" className="h-[34vh] w-[34vh] drop-shadow-[0_0_40px_rgb(201_162_90/0.35)]" />
    <h1 className="titolo text-5xl">{esito.nome}</h1>
    <p className="pannello max-w-3xl px-8 py-5 text-2xl">{esito.descrizione}</p>
    <Btn className="mt-4 text-xl" onClick={onFine}>
      Torna al laboratorio
    </Btn>
  </div>
);

export default Risultato;
