// Ampolla che si riempie (progresso 0-1) con liquido ondeggiante e bolle,
// del colore d'accento dell'arte.
const FLASK = "M80 12h40v76a70 70 0 1 1-40 0z";
const EMPTY = 225; // fondo dell'ampolla
const FULL = 40; // poco sotto il collo

const Flask = ({ progress, className }: { progress: number; className?: string }) => {
  const level = EMPTY - Math.min(Math.max(progress, 0), 1) * (EMPTY - FULL);
  // un'onda lunga 4 periodi da 100: scorrendo di 100 torna identica
  const wave = (y: number) =>
    `M-100 ${y}` +
    Array.from({ length: 5 }, (_, i) => ` q25 -9 50 0 t50 0`).join("") +
    ` V260 H-100z`;
  return (
    <svg viewBox="0 0 200 240" className={className} aria-hidden>
      <defs>
        <clipPath id="flask">
          <path d={FLASK} />
        </clipPath>
        <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity=".55" />
        </linearGradient>
        <radialGradient id="glass" cx="35%" cy="55%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".1" />
          <stop offset="1" stopColor="#fff" stopOpacity=".02" />
        </radialGradient>
      </defs>

      <path d={FLASK} fill="url(#glass)" />
      <g clipPath="url(#flask)">
        <g className="transition-transform duration-1000 ease-linear" style={{ transform: `translateY(${level}px)` }}>
          <path d={wave(0)} fill="var(--primary)" opacity=".35" className="animate-wave [animation-duration:4s]" />
          <path d={wave(4)} fill="url(#liquid)" className="animate-wave" />
        </g>
        {progress > 0.05 &&
          [70, 95, 120, 140].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={215}
              r={3 + (i % 2) * 2}
              fill="#fff"
              opacity=".7"
              className="animate-bubble"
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

export default Flask;
