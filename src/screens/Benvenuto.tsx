import type { CSSProperties } from "react";
import Livello from "../components/Livello";
import type { Dati, Giocatore } from "../lib/data";
import { minuti, tempoPreparazione } from "../lib/data";

const Benvenuto = ({ dati, g, onScegli }: { dati: Dati; g: Giocatore; onScegli: (azione: string) => void }) => {
  const azioni = g.azioni.filter(a => dati.azioni[a]);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 px-16 text-center">
      <div className="flex flex-col items-center gap-3 duration-700 animate-in fade-in slide-in-from-top-4">
        <p className="etichetta">Bentornato</p>
        <h1 className="titolo text-7xl leading-tight">{g.nome}</h1>
      </div>

      {azioni.length ? (
        <>
          <div className="flex gap-4 duration-700 animate-in fade-in">
            <Livello nome="Mani veloci" lv={g.maniVeloci} valore={minuti(tempoPreparazione(dati, g))} />
            <Livello
              nome="Miscelatore"
              lv={g.miscelatore}
              valore={`${dati.config.probabilitaMiscelatore[g.miscelatore] ?? 100}%`}
            />
          </div>

          <p className="text-2xl text-fg/80">Quale arte vuoi praticare oggi?</p>

          {/* ogni card prende il colore della sua arte; l'immagine esce dal bordo */}
          <div className="mt-14 flex gap-8">
            {azioni.map((a, i) => {
              const az = dati.azioni[a];
              return (
                <button
                  key={a}
                  onClick={() => onScegli(a)}
                  style={{ "--primary": az.colore ?? "var(--gold)", animationDelay: `${i * 120}ms` } as CSSProperties}
                  className="pannello group relative flex w-[24vw] flex-col items-center gap-3 px-6 pb-8 pt-28 transition duration-500 animate-in fade-in slide-in-from-bottom-8 fill-mode-backwards active:scale-95"
                >
                  <span className="absolute -top-20 h-44 w-44 rounded-full bg-primary/25 blur-3xl" />
                  <img
                    src={az.immagine}
                    alt=""
                    className="absolute -top-20 h-44 w-44 drop-shadow-[0_10px_30px_rgb(0_0_0/0.6)] transition group-active:scale-110"
                  />
                  <span className="titolo text-4xl">{az.nome}</span>
                  <span className="text-lg text-fg/70">{az.descrizione}</span>
                  <span className="mt-2 h-1 w-12 rounded-full bg-primary shadow-[0_0_12px] shadow-primary" />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <p className="text-2xl text-muted">Non sei ancora iniziato ad alcuna arte alchemica. Rivolgiti a un master.</p>
      )}
    </div>
  );
};

export default Benvenuto;
