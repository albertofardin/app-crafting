import { useMemo } from "react";

// Braci che salgono lente sullo sfondo, del colore d'accento.
// Solo transform/opacity: leggere anche su un tablet sempre acceso.
const Embers = ({ n = 22 }: { n?: number }) => {
  const embers = useMemo(
    () =>
      Array.from({ length: n }, () => ({
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        dur: 9 + Math.random() * 12,
        delay: -Math.random() * 20,
      })),
    [n]
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {embers.map((b, i) => (
        <span
          key={i}
          className="absolute -bottom-4 rounded-full bg-primary animate-rise"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animationDuration: `${b.dur}s`,
            animationDelay: `${b.delay}s`,
            boxShadow: `0 0 ${b.size * 3}px rgb(var(--primary))`,
          }}
        />
      ))}
    </div>
  );
};

export default Embers;
