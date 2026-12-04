import Button from "../components/Button";
import ComponentCard from "../components/ComponentCard";
import { Glyph } from "../components/PrincipleBadge";
import type { Data, Principle, Resource } from "../lib/data";
import { pairPrinciples } from "../lib/data";

// stato di un riquadro: strumento scelto, risorsa lavorata e principi estratti
export interface Slot {
  tool?: string;
  scan?: { tag: string; r: Resource };
  principles?: string[]; // presenti a lavorazione finita
  working?: boolean;
  wasted?: { tool: string; resource: string }; // ultimo tentativo senza risultato
}

export const slotReady = (s: Slot) => !!s.scan && !s.working && !!s.principles?.length;

interface Props {
  data: Data;
  talent: string;
  player: string;
  slots: [Slot, Slot];
  workMs: number;
  onStart: () => void;
}

const Crafting = ({ data, talent, player, slots, workMs, onStart }: Props) => {
  const principle = (id: string): Principle =>
    data.principles.find(p => p.id === id) ?? { id, name: id, color: "#9d94ab" };
  const tool = (id?: string) => data.tools.find(t => t.id === id);
  const resource = (id?: string) => data.resources.find(r => r.id === id);
  const ready = slots.every(slotReady);
  const active = slots.findIndex(s => !slotReady(s));
  const pairs = ready ? pairPrinciples(slots[0].principles!, slots[1].principles!) : [];

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 py-6">
      <div className="flex flex-col items-center gap-1">
        <p className="label">{player}</p>
        <h1 className="title text-5xl">{talent}</h1>
      </div>

      <div className="flex h-[70vh] items-stretch gap-6">
        {slots.map((s, i) => {
          const wastedTool = tool(s.wasted?.tool);
          const wastedRes = resource(s.wasted?.resource);
          return [
            i === 1 && (
              <span
                key="x"
                className="flex h-14 w-14 items-center justify-center self-center rounded-full border border-primary/60 bg-primary/15 text-3xl font-light text-primary shadow-[0_0_30px] shadow-primary/40"
              >
                ×
              </span>
            ),
            <ComponentCard
              key={i}
              label={i ? "Secondo componente" : "Primo componente"}
              active={i === active}
              tool={tool(s.tool)}
              resource={s.scan?.r}
              working={s.working}
              workMs={workMs}
              principles={s.working ? undefined : s.principles?.map(principle)}
              paired={ready ? pairs.length : 3}
              wasted={wastedTool && wastedRes ? { tool: wastedTool, resource: wastedRes } : undefined}
            />,
          ];
        })}
      </div>

      {/* sotto: come si accoppieranno i principi (1° con 1°, 2° con 2°…) e avvio */}
      <div className="flex h-16 items-center gap-6">
        {ready ? (
          <>
            <div className="flex items-center gap-4">
              {pairs.map(([a, b], i) => (
                <span
                  key={i}
                  className="panel flex items-center gap-2 rounded-full px-4 py-1.5 duration-500 animate-in fade-in zoom-in-75 fill-mode-backwards"
                  style={{ animationDelay: `${i * 150}ms` }}
                >
                  <Glyph p={principle(a)} className="h-7 w-7" />
                  <span className="text-muted">×</span>
                  <Glyph p={principle(b)} className="h-7 w-7" />
                </span>
              ))}
            </div>
            <Button className="text-xl" onClick={onStart}>
              Avvia il miscelatore
            </Button>
          </>
        ) : (
          <p className="text-lg text-muted">Per ogni componente: prima lo strumento, poi la risorsa.</p>
        )}
      </div>
    </div>
  );
};

export default Crafting;
