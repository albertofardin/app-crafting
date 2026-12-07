import { useEffect, useRef, type CSSProperties } from "react";

// Animazione della preparazione: particelle nei colori dei principi.
// Ogni 5 secondi cambia movimento, a caso e sempre diverso dal precedente:
// - scambio: due flussi ondulati si incrociano (i colori dei principi, metà da
//   sinistra e metà da destra);
// - vortice orario / antiorario: le particelle si mescolano al centro.
// Le particelle non cambiano direzione di colpo: inseguono il nuovo movimento.
// Il progresso (0-1) ingrandisce un po' le particelle.

type Mode = "exchange" | "cw" | "ccw";
const MODES: Mode[] = ["exchange", "cw", "ccw"];
const SWITCH_MS = 5000;
const N = 120;
const FLATTEN = 0.55; // il vortice è un'ellisse, come visto in prospettiva

interface Particle {
  x: number; // rispetto al centro, in px
  y: number;
  vx: number;
  vy: number;
  side: 1 | -1; // 1 = parte da sinistra, -1 = da destra
  color: string;
  ring: number; // raggio del vortice, frazione del raggio massimo
  lane: number; // corsia nello scambio, da -1 a 1
  phase: number;
  speed: number;
  size: number;
  alpha: number;
}

// sprite sfumato per ogni colore: disegnare immagini costa poco anche sul tablet
const sprite = (color: string) => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.18, color);
  grad.addColorStop(0.5, `${color}55`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
};

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

interface Props {
  colors: string[]; // colori dei principi, ripetuti quante volte compaiono
  progress: number; // 0-1
  className?: string;
  style?: CSSProperties;
}

const Mixing = ({ colors, progress, className, style }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const prog = useRef(progress);
  prog.current = progress;
  const key = colors.join();

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const all = colors.length ? colors : ["#e6b85c"];
    // metà dei colori entra da sinistra, metà da destra (alternati)
    const L = all.filter((_, i) => i % 2 === 0);
    const R = all.length > 1 ? all.filter((_, i) => i % 2 === 1) : all;
    const sprites = new Map(all.map(c => [c, sprite(c)]));

    let w = 0;
    let h = 0;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    const ps: Particle[] = Array.from({ length: N }, (_, i) => {
      const side: 1 | -1 = i % 2 ? -1 : 1;
      const a = Math.random() * Math.PI * 2;
      const ring = 0.25 + Math.random() * 0.7;
      return {
        x: Math.cos(a) * ring * w * 0.3,
        y: Math.sin(a) * ring * h * 0.3,
        vx: 0,
        vy: 0,
        side,
        color: pick(side > 0 ? L : R),
        ring,
        lane: Math.random() * 2 - 1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.6,
        size: 8 + Math.random() * 14,
        alpha: 0.3 + Math.random() * 0.45,
      };
    });

    let mode: Mode = pick(MODES);
    let last = performance.now();
    let switchAt = last + SWITCH_MS;
    let raf = 0;

    const frame = (t: number) => {
      const dt = Math.min((t - last) / 16.7, 3);
      last = t;
      if (t >= switchAt) {
        mode = pick(MODES.filter(m => m !== mode));
        switchAt = t + SWITCH_MS;
      }

      // scia: il fotogramma precedente sbiadisce invece di essere cancellato
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.min(w / 2, h / 2 / FLATTEN) * 0.92;
      const grow = 0.8 + prog.current * 0.6;

      for (const p of ps) {
        let tx: number;
        let ty: number;
        if (mode === "exchange") {
          // corsie ondulate da un lato all'altro; chi esce rientra dal proprio lato
          tx = p.side * 3.2 * p.speed;
          const wave = Math.sin(p.x * 0.018 + t * 0.002 + p.phase) * h * 0.1;
          ty = (p.lane * h * 0.28 + wave - p.y) * 0.06;
          if (p.side > 0 && p.x > w / 2 + 20) p.x = -w / 2 - 20;
          if (p.side < 0 && p.x < -w / 2 - 20) p.x = w / 2 + 20;
        } else {
          // vortice: velocità tangente + richiamo verso il proprio anello
          const dir = mode === "cw" ? 1 : -1;
          const u = p.x;
          const v = p.y / FLATTEN;
          const r = Math.hypot(u, v) || 1;
          const tang = 2.6 * p.speed * dir;
          const pull = (p.ring * maxR - r) * 0.035;
          tx = (-v / r) * tang + (u / r) * pull;
          ty = ((u / r) * tang + (v / r) * pull) * FLATTEN;
        }
        p.vx += (tx - p.vx) * 0.04 * dt;
        p.vy += (ty - p.vy) * 0.04 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const s = p.size * grow;
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(sprites.get(p.color)!, cx + p.x - s / 2, cy + p.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return <canvas ref={ref} className={className} style={style} />;
};

export default Mixing;
