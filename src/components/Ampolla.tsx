// Ampolla che si riempie (progresso 0-1) con liquido ondeggiante e bolle,
// del colore d'accento dell'arte.
const FLASK = "M80 12h40v76a70 70 0 1 1-40 0z";
const VUOTO = 225; // fondo dell'ampolla
const PIENO = 40; // poco sotto il collo

const Ampolla = ({ progresso, className }: { progresso: number; className?: string }) => {
  const livello = VUOTO - Math.min(Math.max(progresso, 0), 1) * (VUOTO - PIENO);
  // un'onda lunga 4 periodi da 100: scorrendo di 100 torna identica
  const onda = (y: number) =>
    `M-100 ${y}` +
    Array.from({ length: 5 }, (_, i) => ` q25 -9 50 0 t50 0`).join("") +
    ` V260 H-100z`;
  return (
    <svg viewBox="0 0 200 240" className={className} aria-hidden>
      <defs>
        <clipPath id="ampolla">
          <path d={FLASK} />
        </clipPath>
        <linearGradient id="liquido" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity=".55" />
        </linearGradient>
        <radialGradient id="vetro" cx="35%" cy="55%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".1" />
          <stop offset="1" stopColor="#fff" stopOpacity=".02" />
        </radialGradient>
      </defs>

      <path d={FLASK} fill="url(#vetro)" />
      <g clipPath="url(#ampolla)">
        <g className="transition-transform duration-1000 ease-linear" style={{ transform: `translateY(${livello}px)` }}>
          <path d={onda(0)} fill="var(--primary)" opacity=".35" className="animate-onda [animation-duration:4s]" />
          <path d={onda(4)} fill="url(#liquido)" className="animate-onda" />
        </g>
        {progresso > 0.05 &&
          [70, 95, 120, 140].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={215}
              r={3 + (i % 2) * 2}
              fill="#fff"
              opacity=".7"
              className="animate-bolla"
              style={{ animationDelay: `${i * 0.7}s` }}
            />
          ))}
      </g>
      <path d={FLASK} fill="none" stroke="rgb(255 255 255 / .55)" strokeWidth="3" />
      <path d="M58 140a48 48 0 0 1 22-36" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
      <rect x="74" y="4" width="52" height="12" rx="6" fill="var(--gold)" opacity=".8" />
    </svg>
  );
};

export default Ampolla;
