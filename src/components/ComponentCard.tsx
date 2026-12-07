import type { CSSProperties, ReactNode } from "react";
import type { Principle, Rarity, Resource, Tool } from "../lib/data";
import { cn } from "../lib/cn";
import PrincipleBadge, { groupPrinciples } from "./PrincipleBadge";

// colore di ogni rarità (bordo, bagliore, etichetta)
export const RARITY_COLOR: Record<Rarity, string> = {
  comune: "#c4bcae",
  "non comune": "#5fd88f",
  rara: "#4fa8ff",
  leggendaria: "#ffb53d",
};

export const RarityChip = ({ r }: { r: Rarity }) => (
  <span
    className="whitespace-nowrap rounded-full border px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.2em]"
    style={{ color: RARITY_COLOR[r], borderColor: `${RARITY_COLOR[r]}80`, background: `${RARITY_COLOR[r]}14` }}
  >
    {r}
  </span>
);

// animazione dello strumento durante la lavorazione
const WORK: Record<string, string> = { mortar: "animate-grind", crucible: "animate-flicker", alembic: "animate-drip" };


const Step = ({ n, children, on, small }: { n: number; children: ReactNode; on: boolean; small?: boolean }) => (
  <span className={cn("flex items-center gap-3 text-left font-semibold leading-tight", small ? "text-base" : "text-lg", on ? "text-fg/90" : "text-muted/50")}>
    <span
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full border text-base",
        on ? "border-primary/70 text-primary" : "border-white/15"
      )}
    >
      {n}
    </span>
    {children}
  </span>
);

interface Props {
  label: string; // "Primo componente"
  active: boolean; // è il riquadro che riceve le prossime scansioni
  tool?: Tool;
  resource?: Resource;
  working?: boolean; // lavorazione in corso (animazione)
  workMs: number;
  principles?: Principle[]; // a lavorazione finita, con i doppioni (Terra, Terra, Sale)
  wasted?: { tool: Tool; resource: Resource }; // ultimo tentativo senza risultato
  compact?: boolean; // con 3-4 componenti affiancati
  className?: string;
}

// Riquadro di un componente: strumento → risorsa → principi estratti.
const ComponentCard = ({ label, active, tool, resource, working, workMs, principles, wasted, compact, className }: Props) => {
  const rar = resource && RARITY_COLOR[resource.rarity];
  const IMG = compact ? "h-[14vh] w-[14vh]" : "h-[19vh] w-[19vh]";
  return (
    <div
      className={cn(
        "panel relative flex h-full flex-col items-center overflow-hidden text-center transition-shadow duration-700",
        compact ? "gap-3 px-4 py-4" : "gap-4 px-7 py-5",
        !resource && "border-dashed",
        className
      )}
      style={
        (rar && !working
          ? { borderColor: `${rar}90`, boxShadow: `0 0 60px -10px ${rar}70, inset 0 1px 0 rgb(255 255 255 / .08)` }
          : active
            ? { boxShadow: "0 0 50px -12px rgb(var(--primary)), inset 0 1px 0 rgb(255 255 255 / .08)" }
            : undefined) as CSSProperties
      }
    >
      <p className="label">{label}</p>

      {/* strumento */}
      {tool ? (
        <div
          key={tool.id}
          className={cn(
            "flex w-full items-center rounded-2xl border bg-black/20 text-left duration-500 animate-in fade-in slide-in-from-top-2",
            compact ? "gap-2 px-2 py-1.5" : "gap-4 px-4 py-2"
          )}
          style={{ borderColor: `${tool.color}66` }}
        >
          <img src={tool.image} alt="" className={cn(compact ? "h-10 w-10" : "h-14 w-14", working && WORK[tool.id])} />
          <div className="flex min-w-0 flex-col">
            <span className={cn("font-bold leading-tight", compact ? "text-base" : "text-xl")} style={{ color: tool.color }}>
              {tool.name}
            </span>
            <span className="text-sm uppercase tracking-[0.2em] text-muted">{tool.verb}</span>
          </div>
        </div>
      ) : (
        <div className={cn("flex w-full items-center justify-center rounded-2xl border border-dashed border-white/15", compact ? "h-[58px]" : "h-[74px]")}>
          <Step n={1} on={active} small={compact}>
            Avvicina uno strumento
          </Step>
        </div>
      )}

      {/* risorsa */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
        {resource ? (
          <div key={resource.id} className="flex flex-col items-center gap-2">
            <div className="relative duration-700 animate-in fade-in zoom-in-75">
              <span className="absolute inset-6 rounded-full blur-3xl" style={{ background: `${rar}40` }} />
              <img
                src={resource.image}
                alt=""
                className={cn(IMG, "relative", working ? "animate-pulse" : "animate-float")}
              />
            </div>
            <h2 className={cn("title leading-tight", compact ? "text-xl" : "text-3xl")}>{resource.name}</h2>
            <div className="flex flex-wrap justify-center gap-2">
              <RarityChip r={resource.rarity} />
              <span className="whitespace-nowrap rounded-full border border-white/15 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                {resource.type}
              </span>
            </div>
          </div>
        ) : wasted ? (
          // lo strumento non ha ricavato nulla: la risorsa è persa, si riprova
          <div key={wasted.resource.id} className="flex flex-col items-center gap-3 duration-500 animate-in fade-in">
            <img
              src={wasted.resource.image}
              alt=""
              className={cn(IMG, "opacity-25 grayscale duration-1000 animate-in zoom-in-110 animate-shake")}
            />
            <p className={cn("font-bold text-fail", compact ? "text-base" : "text-xl")}>{wasted.tool.name}: non ne ricava nulla</p>
            <p className="text-muted">Risorsa perduta: {wasted.resource.name}</p>
          </div>
        ) : (
          <div className={cn(IMG, "relative flex items-center justify-center")}>
            {active && tool && <span className="absolute inset-0 rounded-full border-2 border-primary/50 animate-ripple" />}
            <span className="absolute inset-0 rounded-full border-2 border-dashed border-white/15" />
          </div>
        )}
        {!resource && (
          <Step n={2} on={active && !!tool} small={compact}>
            {wasted ? "Riprova con un'altra risorsa o strumento" : "Avvicina una risorsa"}
          </Step>
        )}
      </div>

      {/* principi */}
      <div className="flex h-[92px] w-full items-center justify-center">
        {working && tool ? (
          <div className="flex w-full flex-col items-center gap-2">
            <span className="font-semibold" style={{ color: tool.color }}>
              {tool.working}…
            </span>
            <div className="h-2 w-3/4 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full animate-fill-bar"
                style={{ background: tool.color, animationDuration: `${workMs}ms`, boxShadow: `0 0 12px ${tool.color}` }}
              />
            </div>
          </div>
        ) : principles ? (
          <div className={cn("flex", compact ? "gap-3" : "gap-5")}>
            {groupPrinciples(principles).map(({ p, qty }, i) => (
              <div key={p.id} style={{ animationDelay: `${i * 200}ms` }} className="duration-500 animate-in fade-in zoom-in-50 fill-mode-backwards">
                <PrincipleBadge p={p} qty={qty} />
              </div>
            ))}
          </div>
        ) : (
          <span className="label text-muted/40">Principi</span>
        )}
      </div>
    </div>
  );
};

export default ComponentCard;
