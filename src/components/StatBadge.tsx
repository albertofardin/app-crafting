import { cn } from "../lib/cn";

// Badge di una statistica del giocatore: nome, livello a pallini (1-3) e valore.
const StatBadge = ({ name, level, value, className }: { name: string; level: number; value: string; className?: string }) => (
  <div className={cn("panel flex items-center gap-4 rounded-full px-6 py-3", className)}>
    <span className="label text-fg/80">{name}</span>
    <span className="flex gap-1.5" aria-label={`livello ${level}`}>
      {[1, 2, 3].map(i => (
        <span
          key={i}
          className={cn("h-2.5 w-2.5 rounded-full", i <= level ? "bg-primary shadow-[0_0_10px] shadow-primary" : "bg-white/15")}
        />
      ))}
    </span>
    <span className="font-semibold tabular-nums text-primary">{value}</span>
  </div>
);

export default StatBadge;
