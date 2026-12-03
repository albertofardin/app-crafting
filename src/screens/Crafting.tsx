import ResourceCard from "../components/ResourceCard";
import type { Risorsa } from "../lib/data";

const Crafting = ({ titolo, risorse }: { titolo: string; risorse: Risorsa[] }) => (
  <div className="flex h-full flex-col items-center justify-center gap-6 py-10">
    <h1 className="titolo text-4xl">{titolo}</h1>
    <div className="flex h-[72vh] items-center gap-8">
      <ResourceCard n={1} risorsa={risorse[0]} />
      <span className="font-title text-6xl text-primary/70">✕</span>
      <ResourceCard n={2} risorsa={risorse[1]} />
    </div>
  </div>
);

export default Crafting;
