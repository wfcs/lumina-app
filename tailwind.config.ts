import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#F29A38", 600: "#E08A2A", 700: "#C9781F" },
        indigo2: "#2F5D3A",
        violet2: "#FCE3C4",
        mint: "#4FCE9A",
        peach: "#FCE3C4",
        positive: "rgb(var(--positive-rgb) / <alpha-value>)",
        danger: "rgb(var(--danger-rgb) / <alpha-value>)",
        warn: "rgb(var(--warn-rgb) / <alpha-value>)",
        neutral: "#8A9A8E",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { xl: "1rem", "2xl": "1.25rem" },
      boxShadow: {
        glow: "0 0 0 1px rgba(242,154,56,0.30), 0 8px 40px -8px rgba(242,154,56,0.45)",
        "glow-mint": "0 0 28px -4px rgba(79,206,154,0.5)",
        "glow-violet": "0 0 30px -4px rgba(242,154,56,0.45)",
        card: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 12px 32px -16px rgba(0,0,0,0.6)",
      },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(10px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        float: { "0%,100%": { transform: "translate(0,0)" }, "50%": { transform: "translate(8px,-12px)" } },
      },
      animation: {
        "fade-up": "fade-up 0.4s cubic-bezier(0.23,1,0.32,1) both",
      },
    },
  },
  plugins: [],
};
export default config;
