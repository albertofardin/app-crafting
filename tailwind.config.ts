import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// stesso schema di arcanadomine: colori come variabili CSS con supporto alpha
// (i valori sono in src/index.css)
const withAlpha = (v: string) =>
  `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`;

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
        sali: {
          "0%": { transform: "translateY(0) scale(1)", opacity: "0" },
          "15%": { opacity: "1" },
          "100%": { transform: "translateY(-105vh) scale(.4)", opacity: "0" },
        },
        fluttua: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" },
        },
        onda: { to: { transform: "translateX(-100px)" } },
        bolla: {
          "0%": { transform: "translateY(0)", opacity: "0" },
          "20%": { opacity: ".9" },
          "100%": { transform: "translateY(-120px)", opacity: "0" },
        },
        luccica: { to: { backgroundPosition: "40px 0" } },
        trema: {
          "0%,100%": { transform: "translateX(0)" },
          "20%,60%": { transform: "translateX(-10px)" },
          "40%,80%": { transform: "translateX(10px)" },
        },
        onde: {
          "0%": { transform: "scale(.6)", opacity: ".8" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
      },
      animation: {
        sali: "sali linear infinite",
        fluttua: "fluttua 4s ease-in-out infinite",
        onda: "onda 2.5s linear infinite",
        bolla: "bolla 3s ease-in infinite",
        luccica: "luccica 1s linear infinite",
        trema: "trema .6s ease-in-out 1",
        onde: "onde 2.4s ease-out infinite",
        "gira-lento": "spin 18s linear infinite",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
