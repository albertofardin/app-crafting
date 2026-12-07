import { useEffect, useRef, useState } from "react";
import Button from "../components/Button";
import { RarityChip, RARITY_COLOR } from "../components/ComponentCard";
import PrincipleBadge from "../components/PrincipleBadge";
import type { AnalysisLevel, Data, Player, Principle, Resource } from "../lib/data";
import { extractable } from "../lib/data";
import { raritiesLabel } from "./Welcome";

interface Props {
  data: Data;
  player: Player;
  level: AnalysisLevel;
  resource?: Resource; // risorsa sotto esame (assente = in attesa)
  start?: number; // inizio dell'esame
  done?: boolean;
  onDone: () => void;
  onAgain: () => void; // esamina un'altra risorsa
  onClose: () => void;
}

// Esame di una risorsa: dopo il tempo del livello di analisi rivela quali
// principi ne ricava ogni strumento che il giocatore sa usare (non le quantità).
// Gli strumenti che non sa usare restano bloccati.
const Analysis = ({ data, player, level, resource, start, done, onDone, onAgain, onClose }: Props) => {
  const [now, setNow] = useState(Date.now());
  const fired = useRef(false);
  const duration = level.seconds;
  const elapsed = start ? Math.min(Math.max((now - start) / 1000, 0), duration) : 0;
  const p = elapsed / duration;
  const principle = (id: string): Principle =>
    data.principles.find(x => x.id === id) ?? { id, name: id, color: "#9d94ab", type: "" };

  useEffect(() => {
    fired.current = false;
    if (!start || done) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [start, done]);
  useEffect(() => {
    if (start && !done && elapsed >= duration && !fired.current) {
      fired.current = true;
      onDone();
    }
  }, [start, done, elapsed, duration, onDone]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-16 text-center">
      <div className="flex flex-col items-center gap-1">
        <p className="label">{player.name}</p>
        <h1 className="title text-5xl">{data.config.analysis.name} una risorsa</h1>
      </div>

      {!resource ? (
        // in attesa della risorsa
        <div className="flex flex-col items-center gap-6">
          <div className="relative flex h-[34vh] w-[34vh] items-center justify-center">
            <span className="absolute inset-0 rounded-full border-2 border-primary/50 animate-ripple" />
            <span className="absolute inset-0 rounded-full border-2 border-dashed border-white/15" />
            <img src={data.config.analysis.image} alt="" className="h-[22vh] w-[22vh] animate-float" />
          </div>
          <p className="text-3xl font-semibold">Avvicina la risorsa da esaminare</p>
          <p className="text-lg text-muted">
            Puoi esaminare: <b className="text-primary">{raritiesLabel(level.rarities)}</b> · {duration} secondi per risorsa · la
            risorsa non viene consumata.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-8">
          {/* risorsa */}
          <div className="flex w-[26vw] flex-col items-center gap-3">
            <div className="relative">
              <span className="absolute inset-6 rounded-full blur-3xl" style={{ background: `${RARITY_COLOR[resource.rarity]}40` }} />
              <img src={resource.image} alt="" className={`relative h-[24vh] w-[24vh] ${done ? "animate-float" : "animate-pulse"}`} />
            </div>
            <h2 className="title text-4xl leading-tight">{resource.name}</h2>
            <div className="flex gap-2">
              <RarityChip r={resource.rarity} />
              <span className="rounded-full border border-white/15 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
                {resource.type}
              </span>
            </div>
          </div>

          {/* esito: un riga per strumento */}
          <div className="panel flex w-[58vw] flex-col gap-2.5 px-5 py-4">
            {!done ? (
              <div className="flex flex-col items-center gap-4 py-10">
                <span className="text-2xl font-semibold text-primary">Esame in corso…</span>
                <div className="h-4 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-primary shadow-[0_0_24px] shadow-primary transition-[width] duration-200 ease-linear"
                    style={{ width: `${p * 100}%` }}
                  />
                </div>
                <span className="text-4xl font-extrabold tabular-nums">{Math.ceil(duration - elapsed)}s</span>
              </div>
            ) : (
              <>
                <p className="label text-left">Principi che puoi ricavare</p>
                {data.tools.map(t => {
                  const known = player.tools.includes(t.id);
                  const ps = extractable(resource, t.id);
                  return (
                    <div
                      key={t.id}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 duration-500 animate-in fade-in slide-in-from-right-4"
                    >
                      <img src={t.image} alt="" className={`h-12 w-12 ${known ? "" : "opacity-30 grayscale"}`} />
                      <span className="w-36 shrink-0 text-left text-lg font-bold leading-tight" style={{ color: known ? t.color : undefined }}>
                        {t.name}
                      </span>
                      <div className="flex flex-1 items-center gap-3">
                        {!known ? (
                          <span className="text-lg text-muted">🔒 Non sai usare questo strumento</span>
                        ) : ps.length ? (
                          ps.map(x => <PrincipleBadge key={x} p={principle(x)} />)
                        ) : (
                          <span className="text-lg font-semibold text-fail">Non ne ricava nulla</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}

      <div className="flex h-14 items-center gap-4">
        {done && (
          <>
            <Button variant="light" className="text-xl" onClick={onClose}>
              Fine
            </Button>
            <Button className="text-xl" onClick={onAgain}>
              Esamina un'altra risorsa
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default Analysis;
