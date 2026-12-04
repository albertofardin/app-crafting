import type { Principle } from "../lib/data";
import { cn } from "../lib/cn";

// Simboli alchemici disegnati in SVG (i caratteri Unicode alchemici mancano su
// molti tablet). Un principio nuovo senza simbolo usa un cerchio semplice.
export const GLYPH: Record<string, string> = {
  fire: "M20 5 L35 33 H5 Z",
  water: "M5 7 H35 L20 35 Z",
  earth: "M5 7 H35 L20 35 Z M9 16 H31",
  air: "M20 5 L35 33 H5 Z M9 24 H31",
  salt: "M20 7 A13 13 0 1 1 19.99 7 Z M7 20 H33",
  sulfur: "M20 3 L31 21 H9 Z M20 21 V37 M13 29 H27",
  mercury: "M12 4 A8 8 0 0 0 28 4 M20 10 A7 7 0 1 1 19.99 10 Z M20 24 V37 M14 31 H26",
  ether: "M20 7 A13 13 0 1 1 19.99 7 Z M20 17 A3 3 0 1 1 19.99 17 Z",
};

export const Glyph = ({ p, className }: { p: Principle; className?: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-label={p.name}>
    <path
      d={GLYPH[p.id] ?? "M20 7 A13 13 0 1 1 19.99 7 Z"}
      fill="none"
      stroke={p.color}
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{ filter: `drop-shadow(0 0 6px ${p.color})` }}
    />
  </svg>
);

// Simbolo nel suo tondo, con il nome sotto (si annota facilmente).
const PrincipleBadge = ({ p, n, dim, className }: { p: Principle; n?: number; dim?: boolean; className?: string }) => (
  <div className={cn("flex flex-col items-center gap-1 transition", dim && "opacity-30 grayscale", className)}>
    <div
      className="relative flex h-14 w-14 items-center justify-center rounded-full border bg-black/30"
      style={{ borderColor: `${p.color}80`, boxShadow: dim ? undefined : `0 0 18px -4px ${p.color}` }}
    >
      <Glyph p={p} className="h-9 w-9" />
      {n != null && (
        <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-bg text-xs font-bold text-muted">
          {n}
        </span>
      )}
    </div>
    <span className="text-sm font-semibold" style={{ color: p.color }}>
      {p.name}
    </span>
  </div>
);

export default PrincipleBadge;
