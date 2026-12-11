import Button from "../components/Button";
import ComponentCard from "../components/ComponentCard";
import { Glyph, groupPrinciples } from "../components/PrincipleBadge";
import type { Data, Resource } from "../lib/data";
import { principleOf } from "../lib/data";

// stato di un riquadro: strumento scelto, risorsa lavorata e principi estratti
export interface Slot {
  tool?: string;
  scan?: { tag: string; r: Resource };
  principles?: string[]; // presenti a lavorazione finita, con i doppioni
  working?: boolean;
  wasted?: { tool: string; resource: string }; // ultimo tentativo senza risultato
}

export const slotReady = (s: Slot) => !!s.scan && !s.working && !!s.principles?.length;

// scorta di principi: tutti quelli estratti dai componenti pronti, in ordine
export const pool = (slots: Slot[]) => slots.filter(slotReady).flatMap(s => s.principles!);

export const MIN_PRINCIPLES = 3; // un terzetto

interface Props {
  data: Data;
  talent: string;
  player: string;
  slots: Slot[];
  carried: string[]; // principi avanzati dalle pozioni precedenti
  max: number; // massimo dei componenti
  workMs: number;
  onStart: () => void;
}

// Componenti: il giocatore ne lavora quanti ne vuole (fino a max). Dopo ogni
// lavorazione riuscita compare un nuovo riquadro; quando la scorta basta per
// almeno un terzetto può passare a scegliere il terzetto (insieme agli avanzi).
const Crafting = ({ data, talent, player, slots, carried, max, workMs, onStart }: Props) => {
  const principle = (id: string) => principleOf(data, id);
  const tool = (id?: string) => data.tools.find(t => t.id === id);
  const resource = (id?: string) => data.resources.find(r => r.id === id);
  const active = slots.findIndex(s => !slotReady(s));
  const stock = [...carried, ...pool(slots)];
  const busy = slots.some(s => s.working);
  const ready = stock.length >= MIN_PRINCIPLES && !busy;
  const compact = slots.length >= 3;
  const width = slots.length >= 4 ? "w-[22vw]" : slots.length === 3 ? "w-[28vw]" : "w-[36vw]";
  const done = slots.filter(slotReady).length;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 py-6">
      <div className="flex flex-col items-center gap-1">
        <p className="label">{player}</p>
        <h1 className="title text-5xl">{talent}</h1>
      </div>

      <div className="flex h-[62vh] items-stretch gap-4">
        {slots.map((s, i) => {
          const wastedTool = tool(s.wasted?.tool);
          const wastedRes = resource(s.wasted?.resource);
          return (
            <ComponentCard
              key={i}
              className={width}
              compact={compact}
              label={`Componente ${i + 1}`}
              active={i === active}
              tool={tool(s.tool)}
              resource={s.scan?.r}
              working={s.working}
              workMs={workMs}
              principles={s.working ? undefined : s.principles?.map(principle)}
              wasted={wastedTool && wastedRes ? { tool: wastedTool, resource: wastedRes } : undefined}
            />
          );
        })}
      </div>

      {/* scorta di principi raccolti finora */}
      <div className="flex h-12 items-center gap-3">
        <span className="label">Scorta</span>
        {stock.length ? (
          groupPrinciples(stock.map(principle)).map(({ p, qty }) => (
            <span key={p.id} className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 py-1 pl-1.5 pr-3">
              <Glyph p={p} className="h-7 w-7" />
              <span className="font-semibold" style={{ color: p.color }}>
                {p.name}
              </span>
              <span className="font-extrabold text-fg/80">×{qty}</span>
            </span>
          ))
        ) : (
          <span className="text-muted/60">ancora nessun principio</span>
        )}
      </div>

      <div className="flex h-14 items-center gap-6">
        {ready ? (
          <>
            {done < max && <p className="text-lg text-muted">Puoi aggiungere altri componenti, oppure</p>}
            <Button className="text-xl in-pop" onClick={onStart}>
              Scegli il terzetto →
            </Button>
          </>
        ) : (
          <p className="text-lg text-muted">
            Per ogni componente: prima lo strumento, poi la risorsa. Servono almeno {MIN_PRINCIPLES} principi
            {done >= max && " (hai raggiunto il massimo dei componenti)"}.
          </p>
        )}
      </div>
    </div>
  );
};

export default Crafting;
