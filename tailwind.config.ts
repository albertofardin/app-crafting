import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

// stesso schema di arcanadomine: colori come variabili CSS con supporto alpha
const withAlpha = (v: string) =>
  `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        title: ["Cinzel", "Georgia", "serif"],
        body: ["'EB Garamond'", "Georgia", "serif"],
      },
      colors: Object.fromEntries(
        ["bg", "fg", "primary", "card", "muted", "border", "succ", "fail", "toxic"].map(
          c => [c, withAlpha(`--${c}`)]
        )
      ),
      keyframes: {
        bolle: {
          "0%": { transform: "translateY(0)", opacity: "0" },
          "20%": { opacity: ".8" },
          "100%": { transform: "translateY(-60px)", opacity: "0" },
        },
      },
      animation: { bolle: "bolle 2.4s ease-in infinite" },
    },
  },
  plugins: [animate],
} satisfies Config;
