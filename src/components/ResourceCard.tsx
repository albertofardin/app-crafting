import type { Rarita, Risorsa } from "../lib/data";
import { cn } from "../lib/cn";

const RARITA: Record<Rarita, string> = {
  comune: "text-[#b8ad98] border-[#6a604e]",
  "non comune": "text-[#8fc070] border-[#4f7a38]",
  rara: "text-[#78a8e8] border-[#3a5a90]",
  leggendaria: "text-[#f0b040] border-[#a8701a]",
};

export const Rarity = ({ r }: { r: Rarita }) => (
  <span className={cn("rounded-full border px-3 py-0.5 font-title text-sm uppercase", RARITA[r])}>
    {r}
  </span>
);

// Riquadro risorsa nella schermata di crafting: vuoto finché non si scansiona.
const ResourceCard = ({ risorsa, n }: { risorsa?: Risorsa; n: number }) => (
  <div
    className={cn(
      "pannello flex h-full w-[38vw] flex-col items-center justify-center gap-3 p-6 text-center",
      !risorsa && "border-dashed bg-card/40"
    )}
  >
    {risorsa ? (
      <div key={risorsa.id} className="flex flex-col items-center gap-3 duration-500 animate-in fade-in zoom-in-90">
        <img src={risorsa.immagine} alt="" className="h-[26vh] w-[26vh] drop-shadow-[0_0_25px_rgb(201_162_90/0.3)]" />
        <h2 className="titolo text-3xl">{risorsa.nome}</h2>
        <div className="flex gap-2">
          <Rarity r={risorsa.rarita} />
          <span className="rounded-full border border-border px-3 py-0.5 font-title text-sm uppercase text-muted">
            {risorsa.tipo}
          </span>
        </div>
        <p className="italic text-fg/80">{risorsa.descrizione}</p>
      </div>
    ) : (
      <>
        <div className="flex h-[26vh] w-[26vh] items-center justify-center rounded-full border-2 border-dashed border-border font-title text-7xl text-border animate-pulse">
          {n}
        </div>
        <p className="font-title text-muted">Avvicina il {n === 1 ? "primo" : "secondo"} cartellino risorsa</p>
      </>
    )}
  </div>
);

export default ResourceCard;
