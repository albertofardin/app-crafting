import ResourceCard from "../components/ResourceCard";
import type { Risorsa } from "../lib/data";

const Crafting = ({ arte, giocatore, risorse }: { arte: string; giocatore: string; risorse: Risorsa[] }) => (
  <div className="flex h-full flex-col items-center justify-center gap-6 py-8">
    <div className="flex flex-col items-center gap-1">
      <p className="etichetta">{giocatore}</p>
      <h1 className="titolo text-5xl">{arte}</h1>
    </div>
    <div className="flex h-[72vh] gap-8">
      <ResourceCard n={1} risorsa={risorse[0]} />
      {/* allineato al centro delle immagini: margine del riquadro (6vh) + metà immagine (13vh) */}
      <span className="mt-[19vh] flex h-16 w-16 -translate-y-1/2 items-center justify-center self-start rounded-full border border-primary/60 bg-primary/15 text-4xl font-light text-primary shadow-[0_0_30px] shadow-primary/40">
        +
      </span>
      <ResourceCard n={2} risorsa={risorse[1]} />
    </div>
  </div>
);

export default Crafting;
