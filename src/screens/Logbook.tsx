import { useMemo, useState } from "react";
import Button from "../components/Button";
import ConfirmModal from "../components/Modal";
import { cn } from "../lib/cn";
import type { Data } from "../lib/data";
import { principleOf } from "../lib/data";
import { clearLog, exportBackup, exportLog, hasBackup, readLog, type LogEntry } from "../lib/log";

type LogOutcome = LogEntry["outcome"];

const OUTCOMES: Record<LogOutcome, { label: string; entry: string; cls: string }> = {
  success: { label: "Riuscite", entry: "Riuscita", cls: "text-succ border-succ/60" },
  stinky: { label: "Maleodoranti", entry: "Maleodorante", cls: "text-toxic border-toxic/60" },
  failure: { label: "In cenere", entry: "In cenere", cls: "text-fail border-fail/60" },
  cancelled: { label: "Annullate", entry: "Annullata", cls: "text-muted border-border" },
  wasted: { label: "Sprecate", entry: "Risorsa sprecata", cls: "text-fail/80 border-fail/40" },
  discarded: { label: "Scartati", entry: "Principi scartati", cls: "text-fail/80 border-fail/40" },
  analysis: { label: "Analisi", entry: "Analisi", cls: "text-[#5fd8c4] border-[#5fd8c4]/60" },
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

// Consultazione del registro (dal più recente), con filtri, download e azzeramento.
const Logbook = ({ data, onClose }: { data: Data; onClose: () => void }) => {
  const [entries, setEntries] = useState(() => readLog().reverse());
  const [outcome, setOutcome] = useState<LogOutcome>();
  const [player, setPlayer] = useState("");
  const [confirm, setConfirm] = useState(false);

  const tools = Object.fromEntries(data.tools.map(t => [t.id, t.name]));
  const pname = (id: string) => principleOf(data, id).name;
  const players = useMemo(
    () => [...new Map(entries.map(v => [v.player.id, v.player.name])).entries()],
    [entries]
  );
  const visible = entries.filter(
    v => (!outcome || v.outcome === outcome) && (!player || v.player.id === player)
  );
  const count = (e: LogOutcome) =>
    entries.filter(v => v.outcome === e && (!player || v.player.id === player)).length;

  const clear = () => {
    exportLog(); // copia di sicurezza prima di cancellare
    clearLog();
    setEntries([]);
    setConfirm(false);
  };

  return (
    <div className="flex h-full flex-col gap-5 px-8 pb-6 pt-5">
      <header className="flex items-center gap-6">
        <Button variant="light" className="px-5 py-2 text-lg" onClick={onClose}>
          ← Chiudi
        </Button>
        <h1 className="title flex-1 text-4xl">Registro del laboratorio</h1>
        {hasBackup() && (
          <Button variant="light" className="py-2 text-lg" onClick={exportBackup} title="Il registro com'era prima dell'ultimo azzeramento">
            Scarica copia di riserva
          </Button>
        )}
        <Button variant="light" className="py-2 text-lg" onClick={exportLog} disabled={!entries.length}>
          Scarica JSON
        </Button>
        <Button
          variant="danger"
          className="py-2 text-lg"
          onClick={() => setConfirm(true)}
          disabled={!entries.length}
        >
          Azzera registro
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-3 text-base font-semibold">
        <button
          onClick={() => setOutcome(undefined)}
          className={cn(
            "rounded-full border px-4 py-1",
            !outcome ? "border-primary bg-primary/15 text-primary" : "border-border text-muted"
          )}
        >
          Tutte · {entries.filter(v => !player || v.player.id === player).length}
        </button>
        {(Object.keys(OUTCOMES) as LogOutcome[]).map(e => (
          <button
            key={e}
            onClick={() => setOutcome(outcome === e ? undefined : e)}
            className={cn("rounded-full border px-4 py-1", OUTCOMES[e].cls, outcome === e && "bg-white/10")}
          >
            {OUTCOMES[e].label} · {count(e)}
          </button>
        ))}
        <select
          value={player}
          onChange={e => setPlayer(e.target.value)}
          className="ml-auto rounded-full border border-white/10 bg-card px-4 py-1.5 text-fg outline-none"
        >
          <option value="">Tutti i giocatori</option>
          {players.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="panel min-h-0 flex-1 overflow-auto select-text">
        {visible.length ? (
          <table className="w-full text-left text-lg">
            <thead className="label sticky top-0 bg-card">
              <tr className="[&>th]:px-4 [&>th]:py-3">
                <th>Data e ora</th>
                <th>Giocatore</th>
                <th>Talento</th>
                <th>Risorse</th>
                <th>Liv.</th>
                <th>Esito</th>
                <th>Risultato</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((v, i) => (
                <tr key={i} className="border-t border-border/50 align-top [&>td]:px-4 [&>td]:py-2">
                  <td className="whitespace-nowrap tabular-nums text-muted">{dateTime(v.date)}</td>
                  <td>{v.player.name}</td>
                  <td>{v.talent === "analysis" ? data.config.analysis.name : (data.talents[v.talent]?.name ?? v.talent)}</td>
                  <td>
                    {v.resources.map((r, j) => (
                      <span key={j}>
                        {j > 0 && " + "}
                        {r.tool && <span className="text-muted">{tools[r.tool] ?? r.tool}: </span>}
                        {r.name}
                      </span>
                    ))}
                    {v.triplets && (
                      <span className="mt-1 block text-sm text-muted">
                        Terzetti:{" "}
                        {v.triplets.length ? v.triplets.map(t => t.map(pname).join(" + ")).join(" · ") : "nessuno"}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-base text-muted" title="Precisione / Velocità">
                    P{v.precision} · V{v.speed}
                  </td>
                  <td>
                    <span className={cn("rounded-full border px-3 text-sm font-semibold", OUTCOMES[v.outcome].cls)}>
                      {OUTCOMES[v.outcome].entry}
                    </span>
                  </td>
                  <td>
                    {v.result ?? "—"}
                    {v.accident && (
                      <span className="mt-1 block text-sm font-semibold text-fail" title={v.accident.title}>
                        ⚠ {v.accident.call}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="flex h-full items-center justify-center text-2xl text-muted">
            {entries.length ? "Nessuna voce per questo filtro." : "Il registro è vuoto."}
          </p>
        )}
      </div>

      <ConfirmModal
        open={confirm}
        title="Azzerare il registro?"
        text={`Verranno cancellate tutte le ${entries.length} voci. Prima di cancellarle ne verrà scaricata una copia in JSON; fino al prossimo azzeramento resta anche una copia di riserva sul tablet.`}
        cancelLabel="Annulla"
        confirmLabel="Scarica copia e azzera"
        onClose={() => setConfirm(false)}
        onConfirm={clear}
      />
    </div>
  );
};

export default Logbook;
