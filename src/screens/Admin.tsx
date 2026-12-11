import { useRef, useState, type ReactNode } from "react";
import Button from "../components/Button";
import { RarityChip } from "../components/ComponentCard";
import ConfirmModal from "../components/Modal";
import { cn } from "../lib/cn";
import {
  findPlayer,
  findResource,
  findTool,
  isMasterKey,
  normalizeTag,
  type Data,
  type Player,
  type Resource,
  type Tool,
} from "../lib/data";
import { discardEdits, editedFiles, shareEdits, stale, type EditFile } from "../lib/edits";
import { readLog } from "../lib/log";
import { useNfc } from "../lib/useNfc";
import Logbook from "./Logbook";

export type AdminPage = "logbook" | "resources" | "tools" | "players";
type Save = <F extends EditFile>(file: F, list: Data[F]) => void;
type Props = {
  data: Data;
  page?: AdminPage;
  onPage: (p?: AdminPage) => void;
  onSave: Save;
  onClose: () => void;
  notify: (msg: string) => void;
};

const KIND: Record<EditFile, string> = { players: "al personaggio", resources: "alla risorsa", tools: "allo strumento" };
const FILE: Record<EditFile, string> = { players: "players.json", resources: "resources.json", tools: "tools.json" };

// a chi appartiene un cartellino: personaggio, risorsa, strumento o badge master
type Owner = { file: EditFile; id: string; name: string };
const ownerOf = (d: Data, tag: string): Owner | "master" | undefined => {
  if (isMasterKey(d, tag)) return "master";
  const p = findPlayer(d, tag);
  if (p) return { file: "players", id: p.id, name: p.name };
  const r = findResource(d, tag);
  if (r) return { file: "resources", id: r.id, name: r.name };
  const t = findTool(d, tag);
  if (t) return { file: "tools", id: t.id, name: t.name };
};

// toglie il cartellino al vecchio proprietario e lo dà al nuovo (stesso file o file diversi)
function moveTag(d: Data, tag: string, to: { file: EditFile; id: string }, from?: Owner) {
  const lists: Partial<Data> = {};
  const edit = <F extends EditFile>(f: F, fn: (x: Data[F][number]) => Data[F][number], id: string) =>
    (lists[f] = ((lists[f] ?? d[f]) as Data[F][number][]).map(x => (x.id === id ? fn(x) : x)) as Data[F]);
  if (from)
    from.file === "players"
      ? edit("players", p => ({ ...p, nfc: "" }), from.id)
      : edit(from.file, x => ({ ...x, nfc: (x as Resource).nfc.filter(n => normalizeTag(n) !== tag) }), from.id);
  to.file === "players"
    ? edit("players", p => ({ ...p, nfc: tag }), to.id)
    : edit(to.file, x => ({ ...x, nfc: [...(x as Resource).nfc, tag] }), to.id);
  return lists;
}

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") ||
  "personaggio";

// Area master: registro, cartellini di risorse e strumenti, personaggi; le modifiche
// restano sul tablet finché non si inviano i JSON (vedi edits.ts).
const Admin = ({ data, page, onPage, onSave, onClose, notify }: Props) => {
  // in attesa di un cartellino: chi lo riceve
  const [waiting, setWaiting] = useState<{ file: EditFile; id: string }>();
  const [move, setMove] = useState<{ text: string; go: () => void }>();
  const [discard, setDiscard] = useState(false);

  const assign = (tag: string) => {
    if (!waiting) return;
    const to = waiting;
    setWaiting(undefined);
    const o = ownerOf(data, tag);
    const go = () => {
      const lists = moveTag(data, tag, to, o === "master" ? undefined : o);
      (Object.keys(lists) as EditFile[]).forEach(f => onSave(f, lists[f]!));
      setMove(undefined);
    };
    if (!o) return go();
    if (o === "master") return notify("È un badge master: non si può usare qui");
    if (o.file === to.file && o.id === to.id) return notify("Questo cartellino è già qui");
    setMove({
      text: `Questo cartellino appartiene già ${KIND[o.file]} «${o.name}».${o.file === "players" ? " Il personaggio resterà senza cartellino." : ""} Vuoi toglierlo da lì e assegnarlo qui?`,
      go,
    });
  };
  useNfc(assign);

  if (page === "logbook") return <Logbook data={data} onClose={() => onPage()} />;

  const edited = editedFiles();
  const shared = { data, onSave, waiting, setWaiting };
  return (
    <div className="flex h-full flex-col gap-5 px-8 pb-6 pt-5">
      <header className="flex items-center gap-6">
        <Button variant="light" className="px-5 py-2 text-lg" onClick={() => (page ? onPage() : onClose())}>
          {page ? "← Indietro" : "← Esci"}
        </Button>
        <h1 className="title flex-1 text-4xl">
          {{ resources: "Risorse", tools: "Strumenti", players: "Personaggi", none: "Area master" }[page ?? "none"]}
        </h1>
        {edited.length > 0 && (
          <>
            <Button variant="danger" className="py-2 text-lg" onClick={() => setDiscard(true)}>
              Scarta modifiche
            </Button>
            <Button className="py-2 text-lg" onClick={() => shareEdits()}>
              Invia JSON ({edited.length})
            </Button>
          </>
        )}
      </header>

      {!page && <Home data={data} edited={edited} onPage={onPage} />}
      {page === "resources" && <Items file="resources" {...shared} />}
      {page === "tools" && <Items file="tools" {...shared} />}
      {page === "players" && <Players {...shared} />}

      <ConfirmModal
        open={!!move}
        title="Cartellino già assegnato"
        text={move?.text ?? ""}
        cancelLabel="Annulla"
        confirmLabel="Sposta qui"
        onClose={() => setMove(undefined)}
        onConfirm={() => move?.go()}
      />
      <ConfirmModal
        open={discard}
        title="Scartare le modifiche?"
        text={`Le modifiche fatte su questo tablet (${edited.map(f => FILE[f]).join(", ")}) andranno perse e l'app tornerà ai dati pubblicati. Se non le hai inviate, inviale prima.`}
        cancelLabel="Annulla"
        confirmLabel="Scarta"
        onClose={() => setDiscard(false)}
        onConfirm={discardEdits}
      />
    </div>
  );
};

const Home = ({ data, edited, onPage }: { data: Data; edited: EditFile[]; onPage: (p: AdminPage) => void }) => {
  const tiles: [AdminPage, string, string][] = [
    ["logbook", "Registro", `${readLog().length} voci`],
    ["resources", "Risorse", `${data.resources.length} risorse`],
    ["tools", "Strumenti", `${data.tools.length} strumenti`],
    ["players", "Personaggi", `${data.players.length} personaggi`],
  ];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10">
      <div className="grid grid-cols-4 gap-5">
        {tiles.map(([p, name, sub], i) => (
          <button
            key={p}
            onClick={() => onPage(p)}
            style={{ animationDelay: `${i * 80}ms` }}
            className="panel flex w-[20vw] flex-col items-center gap-2 px-4 py-10 transition active:scale-95 in-up"
          >
            <span className="title text-3xl">{name}</span>
            <span className="text-muted">{sub}</span>
          </button>
        ))}
      </div>
      <div className="panel max-w-3xl px-7 py-4 text-center text-lg leading-relaxed">
        {edited.length ? (
          <>
            <p>
              Modifiche salvate solo su questo tablet: <b>{edited.map(f => FILE[f]).join(", ")}</b>.
            </p>
            <p className="text-muted">
              Con «Invia JSON» mandale via mail o Drive, poi copia i file in <code>public/data/</code> del repo e
              pubblica una nuova versione: al prossimo aggiornamento dell'app spariranno da qui da sole.
            </p>
            {edited.some(f => stale.has(f)) && (
              <p className="mt-2 font-semibold text-fail">
                Attenzione: dopo queste modifiche è stata pubblicata una versione diversa di{" "}
                {edited.filter(f => stale.has(f)).map(f => FILE[f]).join(", ")}. Le modifiche locali la stanno
                coprendo: inviale e uniscile a mano, oppure scartale.
              </p>
            )}
          </>
        ) : (
          <p className="text-muted">Nessuna modifica in sospeso: i dati sono quelli pubblicati.</p>
        )}
      </div>
    </div>
  );
};

type Shared = {
  data: Data;
  onSave: Save;
  waiting?: { file: EditFile; id: string };
  setWaiting: (w?: { file: EditFile; id: string }) => void;
};

// lista a sinistra, dettaglio a destra
const Split = ({ list, detail }: { list: ReactNode; detail: ReactNode }) => (
  <div className="flex min-h-0 flex-1 gap-5">
    <div className="panel min-h-0 flex-1 overflow-auto p-3">{list}</div>
    <div className="panel min-h-0 w-[38%] overflow-auto p-6">{detail}</div>
  </div>
);

// pulsante "aggiungi/cambia cartellino" con l'attesa della scansione
const ScanButton = ({ label, active, onStart, onCancel }: { label: string; active: boolean; onStart: () => void; onCancel: () => void }) =>
  active ? (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-primary/60 bg-primary/10 px-5 py-3">
      <span className="animate-pulse text-lg font-semibold text-primary">Avvicina il cartellino al lettore…</span>
      <Button variant="light" className="px-5 py-1.5" onClick={onCancel}>
        Annulla
      </Button>
    </div>
  ) : (
    <Button className="w-full" onClick={onStart}>
      {label}
    </Button>
  );

const Items = ({ file, data, onSave, waiting, setWaiting }: Shared & { file: "resources" | "tools" }) => {
  const list: (Resource | Tool)[] = data[file];
  const [sel, setSel] = useState<string | undefined>(list[0]?.id);
  const item = list.find(x => x.id === sel);
  const remove = (n: string) =>
    onSave(file, list.map(x => (x.id === sel ? { ...x, nfc: x.nfc.filter(y => y !== n) } : x)) as Data[typeof file]);

  return (
    <Split
      list={
        <div className="grid grid-cols-2 gap-3">
          {list.map(x => (
            <button
              key={x.id}
              onClick={() => (setSel(x.id), setWaiting())}
              className={cn(
                "flex items-center gap-3 rounded-2xl border bg-black/20 p-3 text-left transition active:scale-95",
                x.id === sel ? "border-primary bg-primary/10" : "border-white/10"
              )}
            >
              <img src={x.image} alt="" className="h-16 w-16 shrink-0 object-contain" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="truncate text-lg font-bold leading-tight">{x.name}</span>
                {"rarity" in x && (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm text-muted">{x.type}</span>
                    <RarityChip r={x.rarity} />
                  </span>
                )}
                <span className={cn("text-sm", x.nfc.length ? "text-muted" : "font-semibold text-fail")}>
                  {x.nfc.length === 1 ? "1 cartellino" : `${x.nfc.length} cartellini`}
                </span>
              </span>
            </button>
          ))}
        </div>
      }
      detail={
        item && (
          <div className="flex flex-col items-center gap-4 text-center">
            <img src={item.image} alt="" className="h-40 w-40 object-contain" />
            <h2 className="title text-3xl">{item.name}</h2>
            {"rarity" in item && (
              <span className="flex items-center gap-2">
                <span className="text-muted">{item.type}</span>
                <RarityChip r={item.rarity} />
              </span>
            )}
            <div className="flex w-full flex-col gap-2">
              <p className="label text-left">Cartellini (UID)</p>
              {item.nfc.map(n => (
                <div key={n} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 px-4 py-2">
                  <code className="select-text text-lg">{n}</code>
                  <Button variant="danger" className="px-4 py-1 text-sm" onClick={() => remove(n)}>
                    Rimuovi
                  </Button>
                </div>
              ))}
              {!item.nfc.length && <p className="text-fail">Nessun cartellino: non si può usare in gioco.</p>}
            </div>
            <ScanButton
              label="+ Aggiungi cartellino"
              active={waiting?.id === item.id && waiting.file === file}
              onStart={() => setWaiting({ file, id: item.id })}
              onCancel={() => setWaiting()}
            />
          </div>
        )
      }
    />
  );
};

const Levels = ({ name, value, onChange }: { name: string; value: number; onChange: (v: number) => void }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="label">{name}</span>
    <span className="flex gap-2">
      {[1, 2, 3].map(v => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={cn(
            "h-11 w-11 rounded-full border text-lg font-bold",
            v === value ? "border-primary bg-primary/20 text-primary" : "border-white/10 text-muted"
          )}
        >
          {v}
        </button>
      ))}
    </span>
  </div>
);

const Chips = ({ name, options, value, onChange }: { name: string; options: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void }) => (
  <div className="flex flex-col gap-2">
    <span className="label">{name}</span>
    <span className="flex flex-wrap gap-2">
      {options.map(o => {
        const on = value.includes(o.id);
        return (
          <button
            key={o.id}
            onClick={() => onChange(on ? value.filter(x => x !== o.id) : [...value, o.id])}
            className={cn(
              "rounded-full border px-4 py-1.5 font-semibold",
              on ? "border-primary bg-primary/20 text-primary" : "border-white/10 text-muted"
            )}
          >
            {on ? "✓ " : ""}
            {o.name}
          </button>
        );
      })}
    </span>
  </div>
);

const Players = ({ data, onSave, waiting, setWaiting }: Shared) => {
  const list = data.players;
  const [sel, setSel] = useState<string | undefined>(list[0]?.id);
  const [del, setDel] = useState(false);
  // creati in questa visita: l'id segue il nome (quelli esistenti lo tengono, è nel registro e nei contatori)
  const fresh = useRef(new Set<string>());
  const p = list.find(x => x.id === sel);

  const uniqueId = (base: string, self?: string) => {
    let id = base;
    for (let i = 2; list.some(x => x.id === id && x.id !== self); i++) id = `${base}-${i}`;
    return id;
  };
  const update = (patch: Partial<Player>) => {
    if (!p) return;
    const next = { ...p, ...patch };
    if (patch.name !== undefined && fresh.current.has(p.id)) {
      next.id = uniqueId(slug(patch.name), p.id);
      fresh.current.delete(p.id);
      fresh.current.add(next.id);
      setSel(next.id);
    }
    onSave("players", list.map(x => (x.id === p.id ? next : x)));
  };
  const create = () => {
    const id = uniqueId("nuovo-personaggio");
    fresh.current.add(id);
    const np: Player = { id, name: "Nuovo personaggio", nfc: "", precision: 1, speed: 1, analysis: 1, talents: [], tools: [], accidents: true };
    onSave("players", [...list, np]);
    setSel(id);
    setWaiting();
  };

  return (
    <Split
      list={
        <div className="flex flex-col gap-2">
          <Button className="mb-1" onClick={create}>
            + Nuovo personaggio
          </Button>
          {list.map(x => (
            <button
              key={x.id}
              onClick={() => (setSel(x.id), setWaiting())}
              className={cn(
                "flex items-center justify-between gap-4 rounded-2xl border bg-black/20 px-4 py-3 text-left transition active:scale-[0.98]",
                x.id === sel ? "border-primary bg-primary/10" : "border-white/10"
              )}
            >
              <span className="flex flex-col">
                <span className="text-lg font-bold">{x.name}</span>
                <span className={cn("text-sm", x.nfc ? "text-muted" : "font-semibold text-fail")}>
                  {x.nfc ? `Cartellino ${x.nfc}` : "Senza cartellino"}
                </span>
              </span>
              <span className="whitespace-nowrap text-muted">
                P{x.precision} · V{x.speed} · A{x.analysis} · talenti {x.talents.length} · strumenti {x.tools.length}
              </span>
            </button>
          ))}
        </div>
      }
      detail={
        p && (
          <div className="flex flex-col gap-5">
            <label className="flex flex-col gap-2">
              <span className="label">Nome</span>
              <input
                value={p.name}
                onChange={e => update({ name: e.target.value })}
                className="rounded-2xl border border-border bg-black/30 px-4 py-2.5 text-2xl font-bold text-fg outline-none focus:border-primary"
              />
            </label>
            <div className="flex flex-col gap-2">
              <span className="label">Cartellino</span>
              <code className={cn("select-text text-lg", !p.nfc && "text-fail")}>{p.nfc || "nessuno: non può entrare in laboratorio"}</code>
              <ScanButton
                label={p.nfc ? "Cambia cartellino" : "+ Assegna cartellino"}
                active={waiting?.id === p.id && waiting.file === "players"}
                onStart={() => setWaiting({ file: "players", id: p.id })}
                onCancel={() => setWaiting()}
              />
            </div>
            <Levels name="Precisione" value={p.precision} onChange={v => update({ precision: v })} />
            <Levels name="Velocità" value={p.speed} onChange={v => update({ speed: v })} />
            <Levels name="Analisi" value={p.analysis} onChange={v => update({ analysis: v })} />
            <Chips
              name="Talenti"
              options={Object.entries(data.talents).map(([id, t]) => ({ id, name: t.name }))}
              value={p.talents}
              onChange={v => update({ talents: v })}
            />
            <Chips name="Strumenti" options={data.tools} value={p.tools} onChange={v => update({ tools: v })} />
            {!p.tools.length && <p className="-mt-3 text-fail">Serve almeno uno strumento.</p>}
            <Chips
              name="Incidenti di laboratorio"
              options={[{ id: "yes", name: "Li subisce" }]}
              value={p.accidents ? ["yes"] : []}
              onChange={v => update({ accidents: v.length > 0 })}
            />
            <Button variant="danger" className="mt-2" onClick={() => setDel(true)}>
              Elimina personaggio
            </Button>
            <ConfirmModal
              open={del}
              title={`Eliminare ${p.name}?`}
              text="Il personaggio sparisce dall'app (le voci del registro restano)."
              cancelLabel="Annulla"
              confirmLabel="Elimina"
              onClose={() => setDel(false)}
              onConfirm={() => {
                onSave("players", list.filter(x => x.id !== p.id));
                setSel(list.find(x => x.id !== p.id)?.id);
                setDel(false);
              }}
            />
          </div>
        )
      }
    />
  );
};

export default Admin;
