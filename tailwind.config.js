import defaultColors from "tailwindcss/colors";
import plugin from "tailwindcss/plugin";

/*
 * ─── ApiCos Design System ────────────────────────────────────────────────
 * Semua warna netral (white, black, gray, slate, neutral, surface) dibaca
 * dari CSS variable, sehingga satu set class Tailwind otomatis berubah saat
 * tema Light / Dark diganti (lihat src/index.css).
 *
 * Aksen utama: Violet / Indigo. Palet rose & pink lama dipetakan ke
 * indigo & violet agar seluruh halaman memakai aksen yang sama.
 */

const v = (name) => `rgb(var(${name}) / <alpha-value>)`;

const neutralScale = {
  50: v("--n-50"),
  100: v("--n-100"),
  200: v("--n-200"),
  300: v("--n-300"),
  400: v("--n-400"),
  500: v("--n-500"),
  600: v("--n-600"),
  700: v("--n-700"),
  800: v("--n-800"),
  900: v("--n-900"),
  950: v("--n-950"),
};

// Warna teks pucat (200–400) terlalu samar di tema terang → gelapkan otomatis.
const LIGHT_TEXT_FIX_COLORS = [
  "violet", "indigo", "purple", "fuchsia", "rose", "pink", "red", "orange",
  "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue",
];

// Tombol / badge solid berwarna tetap memakai teks putih di tema terang.
const SOLID_BG_COLORS = [
  "violet", "indigo", "purple", "fuchsia", "rose", "pink", "red", "orange",
  "amber", "green", "emerald", "teal", "cyan", "sky", "blue",
];

const paletteFor = (name) => {
  if (name === "rose") return defaultColors.indigo;
  if (name === "pink") return defaultColors.violet;
  return defaultColors[name];
};

const themeHelpers = plugin(({ addBase }) => {
  const rules = {};

  // 1) Teks berwarna pucat → versi lebih gelap di Light mode
  LIGHT_TEXT_FIX_COLORS.forEach((c) => {
    const p = paletteFor(c);
    if (!p) return;
    rules[`html.light .text-${c}-200`] = { color: p[700] };
    rules[`html.light .text-${c}-300`] = { color: p[700] };
    rules[`html.light .text-${c}-400`] = { color: p[600] };
  });

  // 2) Background solid berwarna → teks putih tetap putih di Light mode
  const solidSelectors = [];
  SOLID_BG_COLORS.forEach((c) => {
    [400, 500, 600, 700].forEach((s) => {
      solidSelectors.push(`[class~="bg-${c}-${s}"]`);
      solidSelectors.push(`[class~="from-${c}-${s}"]`);
    });
  });
  solidSelectors.push(
    '[class~="bg-[#8b5cf6]"]',
    '[class~="from-[#8b5cf6]"]',
    '[class~="bg-accent"]',
    '[class~="from-accent"]',
    '[style*="#8b5cf6"]',
    ".btn-primary",
  );
  const solidList = solidSelectors.map((s) => `html.light ${s}.text-white, html.light ${s} .text-white`).join(", ");
  rules[solidList] = { color: "#ffffff" };

  addBase(rules);
});

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        white: v("--c-white"),
        black: v("--c-black"),
        gray: neutralScale,
        slate: neutralScale,
        neutral: neutralScale,
        rose: defaultColors.indigo,
        pink: defaultColors.violet,

        // Permukaan (background berlapis)
        surface: {
          DEFAULT: v("--bg"),
          50: v("--bg-1"),
          100: v("--bg-1"),
          200: v("--bg-2"),
          300: v("--bg-3"),
          400: v("--bg-3"),
        },
        // Aksen utama
        accent: {
          DEFAULT: v("--accent"),
          2: v("--accent-2"),
          soft: v("--accent-soft"),
        },
        // Alias lama (kompatibilitas) → kini violet/indigo
        neon: {
          red: "#8b5cf6",
          rose: "#8b5cf6",
          amber: "#a78bfa",
          glow: "rgba(139, 92, 246, 0.35)",
        },
        aurora: {
          cyan: "#22d3ee",
          violet: "#8b5cf6",
          sky: "#38bdf8",
          glow: "rgba(34, 211, 238, 0.35)",
        },
        glass: {
          DEFAULT: "rgb(var(--c-white) / 0.04)",
          light: "rgb(var(--c-white) / 0.08)",
          medium: "rgb(var(--c-white) / 0.12)",
          border: "rgb(var(--c-white) / 0.07)",
          borderHover: "rgb(var(--c-white) / 0.14)",
        },
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "Roboto", "sans-serif"],
        display: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', '"Fira Code"', "monospace"],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      backdropBlur: {
        xs: "2px",
        "3xl": "64px",
      },
      boxShadow: {
        "glow-red": "0 0 20px rgba(139, 92, 246, 0.25), 0 0 60px rgba(139, 92, 246, 0.1)",
        "glow-cyan": "0 0 20px rgba(34, 211, 238, 0.25), 0 0 60px rgba(34, 211, 238, 0.1)",
        "glow-amber": "0 0 20px rgba(251, 191, 36, 0.25), 0 0 60px rgba(251, 191, 36, 0.1)",
        glass: "var(--shadow-sm)",
        "glass-lg": "var(--shadow-lg)",
        "card-hover": "var(--shadow-lg)",
        "inner-glow": "inset 0 0 30px rgb(var(--c-white) / 0.03)",
        soft: "var(--shadow-sm)",
        lift: "var(--shadow-lg)",
        accent: "0 8px 24px -6px rgb(var(--accent) / 0.45)",
      },
      keyframes: {
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.8" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        aurora: {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        "border-glow": {
          "0%, 100%": { borderColor: "rgba(139, 92, 246, 0.2)" },
          "50%": { borderColor: "rgba(139, 92, 246, 0.5)" },
        },
        progress: {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        shimmer: "shimmer 2.5s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
        "glow-pulse": "glow-pulse 3s ease-in-out infinite",
        "slide-up": "slide-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "fade-in": "fade-in 0.4s ease-out forwards",
        aurora: "aurora 8s ease-in-out infinite",
        "border-glow": "border-glow 3s ease-in-out infinite",
      },
    },
  },
  plugins: [themeHelpers],
};
