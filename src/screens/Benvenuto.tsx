import type { Dati, Giocatore } from "../lib/data";
import { minuti, tempoPreparazione } from "../lib/data";

const Benvenuto = ({ dati, g, onScegli }: { dati: Dati; g: Giocatore; onScegli: (azione: string) => void }) => {
  const azioni = g.azioni.filter(a => dati.azioni[a]);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 px-16 text-center">
      <span className="absolute right-4 top-4 font-title text-sm text-muted/60">v{__APP_VERSION__}</span>
      <div>
        <p className="font-title text-xl uppercase tracking-[0.3em] text-muted">Benvenuto</p>
        <h1 className="titolo text-6xl">{g.nome}</h1>
      </div>
      {azioni.length ? (
        <>
          <p className="text-2xl italic">Quale arte vuoi praticare oggi?</p>
          <div className="flex gap-10 font-title text-lg text-muted">
            <span>
              Mani veloci <span className="text-primary">lv{g.maniVeloci}</span> · preparazione{" "}
              {minuti(tempoPreparazione(dati, g))}
            </span>
            <span>
              Miscelatore <span className="text-primary">lv{g.miscelatore}</span> · riuscita{" "}
              {dati.config.probabilitaMiscelatore[g.miscelatore] ?? 100}%
            </span>
          </div>
          <div className="flex gap-8">
            {azioni.map(a => (
              <button
                key={a}
                onClick={() => onScegli(a)}
                className="pannello flex w-[24vw] flex-col items-center gap-3 p-6 transition active:scale-95"
              >
                <img src={dati.azioni[a].immagine} alt="" className="h-36 w-36" />
                <span className="titolo text-3xl">{dati.azioni[a].nome}</span>
                <span className="text-lg italic text-fg/75">{dati.azioni[a].descrizione}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="text-2xl italic text-muted">
          Non sei ancora iniziato ad alcuna arte alchemica. Rivolgiti a un master.
        </p>
      )}
    </div>
  );
};

export default Benvenuto;
