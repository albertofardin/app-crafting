import Button from "../components/Button";
import ComponentCard from "../components/ComponentCard";
import type { Data, Principle, Resource } from "../lib/data";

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
    data.principles.find(p => p.id === id) ?? { id, name: id, color: "#9d94ab", type: "" };
  const tool = (id?: string) => data.tools.find(t => t.id === id);
  const resource = (id?: string) => data.resources.find(r => r.id === id);
  const ready = slots.every(slotReady);
  const active = slots.findIndex(s => !slotReady(s));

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
              wasted={wastedTool && wastedRes ? { tool: wastedTool, resource: wastedRes } : undefined}
            />,
          ];
        })}
      </div>

      {/* sotto: con i due componenti pronti si passa all'abbinamento dei principi */}
      <div className="flex h-16 items-center gap-6">
        {ready ? (
          <Button className="text-xl duration-500 animate-in fade-in zoom-in-90" onClick={onStart}>
            Abbina i principi →
          </Button>
        ) : (
          <p className="text-lg text-muted">Per ogni componente: prima lo strumento, poi la risorsa.</p>
        )}
      </div>
    </div>
  );
};

export default Crafting;
