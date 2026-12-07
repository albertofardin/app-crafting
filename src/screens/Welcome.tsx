import type { CSSProperties, ReactNode } from "react";
import type { Data, Player, Rarity } from "../lib/data";
import {
  analysisLevel,
  brewingSeconds,
  failChance,
  formatMinutes,
  speedFactor,
  speedLabel,
  yieldLabel,
  yieldRange,
} from "../lib/data";
import { channels } from "../lib/color";
import { cn } from "../lib/cn";

const RARITY_PLURAL: Record<Rarity, string> = {
  comune: "comuni",
  "non comune": "non comuni",
  rara: "rare",
  leggendaria: "leggendarie",
};

// rarità esaminabili: "solo comuni", "fino alle non comuni", "tutte le risorse"
export const raritiesLabel = (rs: Rarity[]) =>
  rs.length >= Object.keys(RARITY_PLURAL).length
    ? "tutte le risorse"
    : rs.length === 1
      ? `solo ${RARITY_PLURAL[rs[0]]}`
      : `fino alle ${RARITY_PLURAL[rs[rs.length - 1]]}`;

// una voce della scheda personaggio: nome, livello a pallini, valore
const Stat = ({ name, level, children }: { name: string; level?: number; children: ReactNode }) => (
  <div className="flex flex-col items-center gap-1.5 px-6">
    <span className="label text-fg/70">{name}</span>
    {level != null && (
      <span className="flex gap-1.5" aria-label={`livello ${level}`}>
        {[1, 2, 3].map(i => (
          <span
            key={i}
            className={cn("h-2.5 w-2.5 rounded-full", i <= level ? "bg-primary shadow-[0_0_10px] shadow-primary" : "bg-white/15")}
          />
        ))}
      </span>
    )}
    <span className="whitespace-nowrap text-base font-semibold tabular-nums text-primary">{children}</span>
  </div>
);

interface Props {
  data: Data;
  player: Player;
  onChoose: (talent: string) => void;
  onAnalyze: () => void;
}

const Welcome = ({ data, player, onChoose, onAnalyze }: Props) => {
  // tutte le arti del regolamento: quelle non ancora apprese restano visibili
  // ma bloccate, come promemoria di cosa si può imparare crescendo
  const talents = Object.keys(data.talents);
  const learned = talents.filter(a => player.talents.includes(a));
  const fail = failChance(data, player);
  const an = analysisLevel(data, player);
  const cfg = data.config.analysis;

  // prima l'esame delle risorse, poi i talenti
  const cards = [
    {
      key: "analysis",
      name: cfg.name,
      description: cfg.description,
      image: cfg.image,
      color: cfg.color,
      ok: !!an,
      chip: an ? (an.seconds < 60 ? `${an.seconds} s` : formatMinutes(an.seconds)) : "Non sai esaminare",
      onClick: onAnalyze,
    },
    ...talents.map(a => {
      const t = data.talents[a];
      const ok = learned.includes(a);
      return {
        key: a,
        name: t.name,
        description: t.description,
        image: t.image,
        color: t.color,
        ok,
        chip: ok ? `da ${formatMinutes(brewingSeconds(data, player, a))}` : "Non ancora appreso",
        onClick: () => onChoose(a),
      };
    }),
  ];

  return (
    <div className="flex h-full flex-col items-center justify-center gap-7 px-12 text-center">
      <div className="flex flex-col items-center gap-2 duration-700 animate-in fade-in slide-in-from-top-4">
        <p className="label">Bentornato</p>
        <h1 className="title text-6xl leading-tight">{player.name}</h1>
      </div>

      {/* scheda personaggio: livelli e strumenti */}
      <div className="panel flex items-center divide-x divide-white/10 rounded-3xl py-3 duration-700 animate-in fade-in">
        <Stat name="Precisione" level={player.precision}>
          {yieldLabel(yieldRange(data, player))}
        </Stat>
        <Stat name="Velocità" level={player.speed}>
          {speedLabel(speedFactor(data, player))}
        </Stat>
        <Stat name="Controllo" level={player.focus}>
          {fail ? `${fail}% cenere` : "nessun rischio"}
        </Stat>
        <Stat name="Analisi" level={player.analysis}>
          {an ? raritiesLabel(an.rarities) : "non sa esaminare"}
        </Stat>
        <div className="flex flex-col items-center gap-1.5 px-6">
          <span className="label text-fg/70">Strumenti</span>
          <span className="flex gap-2">
            {data.tools.map(t => {
              const ok = player.tools.includes(t.id);
              return (
                <span key={t.id} className="relative" title={ok ? t.name : `${t.name}: non sa usarlo`}>
                  <img src={t.image} alt={t.name} className={cn("h-11 w-11", !ok && "opacity-25 grayscale")} />
                  {!ok && (
                    <span className="absolute inset-0 flex items-center justify-center text-muted">
                      <Lock />
                    </span>
                  )}
                </span>
              );
            })}
          </span>
        </div>
      </div>

      <p className="text-2xl text-fg/80">
        {learned.length || an
          ? "Cosa vuoi fare oggi?"
          : "Non conosci ancora nessuna arte alchemica: rivolgiti a un master per apprenderne una."}
      </p>

      {/* ogni card prende il colore della sua arte; l'immagine esce dal bordo */}
      <div className="mt-12 flex gap-5">
        {cards.map((c, i) => (
          <button
            key={c.key}
            disabled={!c.ok}
            onClick={c.onClick}
            style={{ "--primary": c.ok ? channels(c.color ?? "var(--gold)") : "var(--muted)", animationDelay: `${i * 120}ms` } as CSSProperties}
            className={`panel group relative flex w-[21vw] flex-col items-center gap-2 px-4 pb-6 pt-24 transition duration-500 animate-in fade-in slide-in-from-bottom-8 fill-mode-backwards ${
              c.ok ? "active:scale-95" : "!border-white/10 !bg-white/[0.03]"
            }`}
          >
            {c.ok && <span className="absolute -top-16 h-36 w-36 rounded-full bg-primary/25 blur-3xl" />}
            <img
              src={c.image}
              alt=""
              className={`absolute -top-16 h-36 w-36 transition ${
                c.ok ? "drop-shadow-[0_10px_30px_rgb(0_0_0/0.6)] group-active:scale-110" : "opacity-35 grayscale"
              }`}
            />
            <span className={`title text-3xl ${c.ok ? "" : "opacity-50"}`}>{c.name}</span>
            <span className={`whitespace-pre-line text-base leading-snug ${c.ok ? "text-fg/70" : "text-fg/35"}`}>{c.description}</span>
            <span
              className={cn(
                "mt-1 flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums",
                c.ok ? "border-primary/40 bg-primary/10 text-primary" : "border-white/10 bg-white/5 text-muted"
              )}
            >
              {c.ok ? <Hourglass /> : <Lock />}
              {c.chip}
            </span>
          </button>
        ))}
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
