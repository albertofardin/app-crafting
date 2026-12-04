import ResourceCard from "../components/ResourceCard";
import type { Resource } from "../lib/data";

const Crafting = ({ action, player, resources }: { action: string; player: string; resources: Resource[] }) => (
  <div className="flex h-full flex-col items-center justify-center gap-6 py-8">
    <div className="flex flex-col items-center gap-1">
      <p className="label">{player}</p>
      <h1 className="title text-5xl">{action}</h1>
    </div>
    <div className="flex h-[72vh] gap-8">
      <ResourceCard n={1} resource={resources[0]} />
      {/* allineato al centro delle immagini: margine del riquadro (6vh) + metà immagine (13vh) */}
      <span className="mt-[19vh] flex h-16 w-16 -translate-y-1/2 items-center justify-center self-start rounded-full border border-primary/60 bg-primary/15 text-4xl font-light text-primary shadow-[0_0_30px] shadow-primary/40">
        +
      </span>
      <ResourceCard n={2} resource={resources[1]} />
    </div>
  </div>
);

export default Crafting;
