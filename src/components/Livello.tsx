import { cn } from "../lib/cn";

// Badge di un'abilità del giocatore: nome, livello a pallini (1-3) e valore.
const Livello = ({ nome, lv, valore, className }: { nome: string; lv: number; valore: string; className?: string }) => (
  <div className={cn("pannello flex items-center gap-4 rounded-full px-6 py-3", className)}>
    <span className="etichetta text-fg/80">{nome}</span>
    <span className="flex gap-1.5" aria-label={`livello ${lv}`}>
      {[1, 2, 3].map(i => (
        <span
          key={i}
          className={cn(
            "h-2.5 w-2.5 rounded-full",
            i <= lv ? "bg-primary shadow-[0_0_10px] shadow-primary" : "bg-white/15"
          )}
        />
      ))}
    </span>
    <span className="font-semibold tabular-nums text-primary">{valore}</span>
  </div>
);

export default Livello;
