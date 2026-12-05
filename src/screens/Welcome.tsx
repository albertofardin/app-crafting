import type { CSSProperties } from "react";
import StatBadge from "../components/StatBadge";
import type { Data, Player } from "../lib/data";
import { brewingSeconds, formatMinutes, speedFactor, speedLabel, successChance } from "../lib/data";
import { channels } from "../lib/color";

const Welcome = ({ data, player, onChoose }: { data: Data; player: Player; onChoose: (talent: string) => void }) => {
  // tutte le arti del regolamento: quelle non ancora apprese restano visibili
  // ma bloccate, come promemoria di cosa si può imparare crescendo
  const talents = Object.keys(data.talents);
  const learned = talents.filter(a => player.talents.includes(a));
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 px-16 text-center">
      <div className="flex flex-col items-center gap-3 duration-700 animate-in fade-in slide-in-from-top-4">
        <p className="label">Bentornato</p>
        <h1 className="title text-7xl leading-tight">{player.name}</h1>
      </div>

      <div className="flex gap-4 duration-700 animate-in fade-in">
        <StatBadge name="Precisione" level={player.precision} value={`${successChance(data, player)}% riuscita`} />
        <StatBadge name="Velocità" level={player.speed} value={speedLabel(speedFactor(data, player))} />
      </div>

      <p className="text-2xl text-fg/80">
        {learned.length
          ? "Quale talento vuoi usare oggi?"
          : "Non conosci ancora nessun talento alchemico: rivolgiti a un master per apprenderne uno."}
      </p>

      {/* ogni card prende il colore della sua arte; l'immagine esce dal bordo */}
      <div className="mt-14 flex gap-8">
        {talents.map((a, i) => {
          const talent = data.talents[a];
          const ok = learned.includes(a);
          return (
            <button
              key={a}
              disabled={!ok}
              onClick={() => onChoose(a)}
              style={{ "--primary": ok ? channels(talent.color ?? "var(--gold)") : "var(--muted)", animationDelay: `${i * 120}ms` } as CSSProperties}
              className={`panel group relative flex w-[24vw] flex-col items-center gap-3 px-6 pb-8 pt-28 transition duration-500 animate-in fade-in slide-in-from-bottom-8 fill-mode-backwards ${
                ok ? "active:scale-95" : "!border-white/10 !bg-white/[0.03]"
              }`}
            >
              {ok && <span className="absolute -top-20 h-44 w-44 rounded-full bg-primary/25 blur-3xl" />}
              <img
                src={talent.image}
                alt=""
                className={`absolute -top-20 h-44 w-44 transition ${
                  ok ? "drop-shadow-[0_10px_30px_rgb(0_0_0/0.6)] group-active:scale-110" : "opacity-35 grayscale"
                }`}
              />
              <span className={`title text-4xl ${ok ? "" : "opacity-50"}`}>{talent.name}</span>
              <span className={`whitespace-pre-line text-lg ${ok ? "text-fg/70" : "text-fg/35"}`}>{talent.description}</span>
              {ok ? (
                <span className="mt-1 flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-base font-semibold tabular-nums text-primary">
                  <Hourglass />
                  {formatMinutes(brewingSeconds(data, player, a))}
                </span>
              ) : (
                <span className="mt-1 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-base font-semibold text-muted">
                  <Lock />
                  Talento non ancora appreso
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const Lock = () => <Icon d="M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3" />;
const Hourglass = () => <Icon d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" />;

export default Welcome;
