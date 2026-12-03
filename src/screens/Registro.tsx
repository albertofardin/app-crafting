import { useMemo, useState } from "react";
import Btn from "../components/Btn";
import ConfirmModal from "../components/Modal";
import { cn } from "../lib/cn";
import type { Dati } from "../lib/data";
import { azzeraLog, esportaLog, leggiLog, type VoceLog } from "../lib/log";

type EsitoLog = VoceLog["esito"];

const ESITI: Record<EsitoLog, { label: string; voce: string; cls: string }> = {
  successo: { label: "Riuscite", voce: "Riuscita", cls: "text-succ border-succ/60" },
  maleodorante: { label: "Maleodoranti", voce: "Maleodorante", cls: "text-toxic border-toxic/60" },
  fallito: { label: "Fallite", voce: "Fallita", cls: "text-fail border-fail/60" },
  annullato: { label: "Annullate", voce: "Annullata", cls: "text-muted border-border" },
};

const dataOra = (iso: string) =>
  new Date(iso).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

// Consultazione del registro (dal più recente), con filtri, download e azzeramento.
const Registro = ({ dati, onChiudi }: { dati: Dati; onChiudi: () => void }) => {
  const [voci, setVoci] = useState(() => leggiLog().reverse());
  const [esito, setEsito] = useState<EsitoLog>();
  const [giocatore, setGiocatore] = useState("");
  const [conferma, setConferma] = useState(false);

  const giocatori = useMemo(
    () => [...new Map(voci.map(v => [v.giocatore.id, v.giocatore.nome])).entries()],
    [voci]
  );
  const visibili = voci.filter(
    v => (!esito || v.esito === esito) && (!giocatore || v.giocatore.id === giocatore)
  );
  const conta = (e: EsitoLog) =>
    voci.filter(v => v.esito === e && (!giocatore || v.giocatore.id === giocatore)).length;

  const azzera = () => {
    esportaLog(); // copia di sicurezza prima di cancellare
    azzeraLog();
    setVoci([]);
    setConferma(false);
  };

  return (
    <div className="flex h-full flex-col gap-5 px-8 pb-6 pt-5">
      <header className="flex items-center gap-6">
        <Btn variant="light" className="px-5 py-2 text-lg" onClick={onChiudi}>
          ← Chiudi
        </Btn>
        <h1 className="titolo flex-1 text-4xl">Registro del laboratorio</h1>
        <Btn variant="light" className="py-2 text-lg" onClick={esportaLog} disabled={!voci.length}>
          Scarica JSON
        </Btn>
        <Btn
          className="border-fail bg-fail/15 py-2 text-lg text-fail shadow-none"
          onClick={() => setConferma(true)}
          disabled={!voci.length}
        >
          Azzera registro
        </Btn>
      </header>

      <div className="flex flex-wrap items-center gap-3 font-title text-base">
        <button
          onClick={() => setEsito(undefined)}
          className={cn(
            "rounded-full border-2 px-4 py-1",
            !esito ? "border-primary bg-primary/15 text-primary" : "border-border text-muted"
          )}
        >
          Tutte · {voci.filter(v => !giocatore || v.giocatore.id === giocatore).length}
        </button>
        {(Object.keys(ESITI) as EsitoLog[]).map(e => (
          <button
            key={e}
            onClick={() => setEsito(esito === e ? undefined : e)}
            className={cn("rounded-full border-2 px-4 py-1", ESITI[e].cls, esito === e && "bg-white/10")}
          >
            {ESITI[e].label} · {conta(e)}
          </button>
        ))}
        <select
          value={giocatore}
          onChange={e => setGiocatore(e.target.value)}
          className="ml-auto rounded-lg border-2 border-border bg-card px-4 py-1 text-fg outline-none"
        >
          <option value="">Tutti i giocatori</option>
          {giocatori.map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </div>

      <div className="pannello min-h-0 flex-1 overflow-auto select-text">
        {visibili.length ? (
          <table className="w-full text-left text-lg">
            <thead className="sticky top-0 bg-card font-title text-sm uppercase tracking-wider text-muted">
              <tr className="[&>th]:px-4 [&>th]:py-3">
                <th>Data e ora</th>
                <th>Giocatore</th>
                <th>Arte</th>
                <th>Risorse</th>
                <th>Liv.</th>
                <th>Esito</th>
                <th>Risultato</th>
              </tr>
            </thead>
            <tbody>
              {visibili.map((v, i) => (
                <tr key={i} className="border-t border-border/50 align-top [&>td]:px-4 [&>td]:py-2">
                  <td className="whitespace-nowrap tabular-nums text-muted">{dataOra(v.data)}</td>
                  <td>{v.giocatore.nome}</td>
                  <td>{dati.azioni[v.azione]?.nome ?? v.azione}</td>
                  <td>{v.risorse.map(r => r.nome).join(" + ")}</td>
                  <td className="whitespace-nowrap text-base text-muted" title="Miscelatore / Mani veloci">
                    M{v.miscelatore}
                    {v.maniVeloci != null && ` · V${v.maniVeloci}`}
                  </td>
                  <td>
                    <span className={cn("rounded-full border px-3 font-title text-sm", ESITI[v.esito].cls)}>
                      {ESITI[v.esito].voce}
                    </span>
                  </td>
                  <td>{v.risultato ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="flex h-full items-center justify-center text-2xl italic text-muted">
            {voci.length ? "Nessuna voce per questo filtro." : "Il registro è vuoto."}
          </p>
        )}
      </div>

      <ConfirmModal
        open={conferma}
        title="Azzerare il registro?"
        text={`Verranno cancellate tutte le ${voci.length} voci. Prima di cancellarle ne verrà scaricata una copia in JSON.`}
        cancelLabel="Annulla"
        confirmLabel="Scarica copia e azzera"
        onClose={() => setConferma(false)}
        onConfirm={azzera}
      />
    </div>
  );
};

export default Registro;
