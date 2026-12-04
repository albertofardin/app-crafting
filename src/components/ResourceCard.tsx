import type { CSSProperties } from "react";
import type { Rarity, Resource } from "../lib/data";
import { cn } from "../lib/cn";

// colore di ogni rarità (bordo, bagliore, etichetta)
export const RARITY_COLOR: Record<Rarity, string> = {
  comune: "#c4bcae",
  "non comune": "#5fd88f",
  rara: "#4fa8ff",
  leggendaria: "#ffb53d",
};

export const RarityChip = ({ r }: { r: Rarity }) => (
  <span
    className="rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
    style={{ color: RARITY_COLOR[r], borderColor: `${RARITY_COLOR[r]}80`, background: `${RARITY_COLOR[r]}14` }}
  >
    {r}
  </span>
);

// Riquadro risorsa nella schermata di crafting: vuoto finché non si scansiona.
// Struttura fissa (immagine in alto, poi nome e testo): il cerchio vuoto occupa
// esattamente il posto dell'immagine, così i due riquadri restano allineati
// qualunque sia la lunghezza di nomi e descrizioni.
const IMG = "h-[26vh] w-[26vh]";

const ResourceCard = ({ resource, n }: { resource?: Resource; n: number }) => {
  const color = resource && RARITY_COLOR[resource.rarity];
  return (
    <div
      className={cn(
        "panel relative flex h-full w-[38vw] flex-col items-center overflow-hidden px-8 pt-[6vh] text-center transition-shadow duration-700",
        !resource && "border-dashed bg-none"
      )}
      style={
        color
          ? ({ borderColor: `${color}90`, boxShadow: `0 0 60px -10px ${color}70, inset 0 1px 0 rgb(255 255 255 / .08)` } as CSSProperties)
          : undefined
      }
    >
      {resource ? (
        <div key={resource.id} className="flex flex-col items-center gap-4">
          {/* lampo della rivelazione */}
          <span
            className="pointer-events-none absolute inset-0 duration-1000 animate-out fade-out fill-mode-forwards"
            style={{ background: `radial-gradient(circle at 50% 30%, ${color}55, transparent 70%)` }}
          />
          <div className="relative duration-700 animate-in fade-in zoom-in-75">
            <span className="absolute inset-6 rounded-full blur-3xl" style={{ background: `${color}40` }} />
            <img src={resource.image} alt="" className={cn(IMG, "relative animate-float")} />
          </div>
          <div className="flex flex-col items-center gap-4 duration-700 animate-in fade-in slide-in-from-bottom-4 fill-mode-backwards [animation-delay:200ms]">
            <h2 className="title text-3xl leading-tight">{resource.name}</h2>
            <div className="flex gap-2">
              <RarityChip r={resource.rarity} />
              <span className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                {resource.type}
              </span>
            </div>
            <p className="text-lg leading-relaxed text-fg/75">{resource.description}</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <div className={cn(IMG, "relative flex items-center justify-center")}>
            <span className="absolute inset-0 rounded-full border-2 border-primary/50 animate-ripple" />
            <span className="absolute inset-0 rounded-full border-2 border-dashed border-primary/40" />
            <span className="font-title text-7xl text-primary/60">{n}</span>
          </div>
          <h2 className="font-title text-3xl font-bold leading-tight text-fg/80">
            {n === 1 ? "Prima" : "Seconda"} risorsa
          </h2>
          <p className="text-lg text-muted">Avvicina il cartellino al lettore</p>
        </div>
      )}
    </div>
  );
};

export default ResourceCard;
