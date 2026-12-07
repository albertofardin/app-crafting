import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// colori come variabili CSS con i soli canali RGB (valori in src/index.css):
// rgb(r g b / a) funziona anche sui Safari vecchi, color-mix() no
const withAlpha = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        title: ["Cinzel", "Georgia", "serif"],
        body: ["Manrope", "system-ui", "sans-serif"],
      },
      colors: Object.fromEntries(
        ["bg", "fg", "primary", "gold", "card", "muted", "border", "succ", "fail", "toxic"].map(
          c => [c, withAlpha(`--${c}`)]
        )
      ),
      keyframes: {
        // braci che salgono sullo sfondo
        rise: {
          "0%": { transform: "translateY(0) scale(1)", opacity: "0" },
          "15%": { opacity: "1" },
          "100%": { transform: "translateY(-105vh) scale(.4)", opacity: "0" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" },
        },
        wave: { to: { transform: "translateX(-100px)" } },
        bubble: {
          "0%": { transform: "translateY(0)", opacity: "0" },
          "20%": { opacity: ".9" },
          "100%": { transform: "translateY(-120px)", opacity: "0" },
        },
        // riflesso di luce che attraversa la barra di preparazione
        sheen: { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(400%)" } },
        shake: {
          "0%,100%": { transform: "translateX(0)" },
          "20%,60%": { transform: "translateX(-10px)" },
          "40%,80%": { transform: "translateX(10px)" },
        },
        // lavorazione degli strumenti
        grind: {
          "0%,100%": { transform: "rotate(-10deg) translateY(0)" },
          "50%": { transform: "rotate(10deg) translateY(6px)" },
        },
        flicker: {
          "0%,100%": { transform: "scale(1)", filter: "brightness(1)" },
          "30%": { transform: "scale(1.04)", filter: "brightness(1.3)" },
          "60%": { transform: "scale(.98)", filter: "brightness(.9)" },
        },
        drip: {
          "0%,100%": { transform: "translateY(0) rotate(-3deg)" },
          "50%": { transform: "translateY(-8px) rotate(3deg)" },
        },
        "fill-bar": { from: { width: "0%" }, to: { width: "100%" } },
        breathe: {
          "0%,100%": { transform: "scale(.9)", opacity: ".55" },
          "50%": { transform: "scale(1.08)", opacity: "1" },
        },
        ripple: {
          "0%": { transform: "scale(.6)", opacity: ".8" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
      },
      animation: {
        rise: "rise linear infinite",
        float: "float 4s ease-in-out infinite",
        wave: "wave 2.5s linear infinite",
        bubble: "bubble 3s ease-in infinite",
        sheen: "sheen 2.4s ease-in-out infinite",
        shake: "shake .6s ease-in-out 1",
        grind: "grind .5s ease-in-out infinite",
        flicker: "flicker .4s ease-in-out infinite",
        drip: "drip 1.2s ease-in-out infinite",
        "fill-bar": "fill-bar linear forwards",
        breathe: "breathe 5s ease-in-out infinite",
        ripple: "ripple 2.4s ease-out infinite",
        "spin-slow": "spin 18s linear infinite",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
