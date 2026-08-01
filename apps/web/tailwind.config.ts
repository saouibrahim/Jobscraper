import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        muted: "hsl(var(--muted) / <alpha-value>)",
        "muted-foreground": "hsl(var(--muted-foreground) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        card: "hsl(var(--card) / <alpha-value>)",
        "card-foreground": "hsl(var(--card-foreground) / <alpha-value>)",
        primary: "hsl(var(--primary) / <alpha-value>)",
        "primary-hover": "hsl(var(--primary-hover) / <alpha-value>)",
        "primary-foreground": "hsl(var(--primary-foreground) / <alpha-value>)",
        accent: "hsl(var(--accent) / <alpha-value>)",
        "accent-foreground": "hsl(var(--accent-foreground) / <alpha-value>)",
        "accent-border": "hsl(var(--accent-border) / <alpha-value>)",
        navy: "hsl(var(--navy) / <alpha-value>)",
        "deep-blue": "hsl(var(--deep-blue) / <alpha-value>)",
        danger: "hsl(var(--danger) / <alpha-value>)",
        success: "hsl(var(--success) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)"
      },
      borderRadius: {
        lg: "0.625rem",
        xl: "1rem",
        "2xl": "1.5rem",
        "3xl": "2rem"
      },
      boxShadow: {
        1: "var(--shadow-1)",
        2: "var(--shadow-2)",
        3: "var(--shadow-3)",
        soft: "var(--shadow-soft)",
        panel: "0 1px 0 rgba(255, 255, 255, 0.06) inset, 0 22px 70px rgba(0, 0, 0, 0.18)"
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      letterSpacing: {
        tightest: "-0.035em",
        tighter: "-0.03em",
        tight: "-0.018em"
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-out": { from: { opacity: "1" }, to: { opacity: "0" } },
        "dialog-in": {
          from: { opacity: "0", transform: "translate(-50%, -50%) scale(0.98) translateY(8px)" },
          to: { opacity: "1", transform: "translate(-50%, -50%) scale(1) translateY(0)" }
        },
        // The sheet is already legible before it finishes moving, per the
        // nothing-enters-from-nowhere rule: 0.92 opacity, 16px of travel.
        "sheet-in": {
          from: { opacity: "0.92", transform: "translateX(-16px)" },
          to: { opacity: "1", transform: "translateX(0)" }
        },
        "sheet-out": {
          from: { opacity: "1", transform: "translateX(0)" },
          to: { opacity: "0", transform: "translateX(-16px)" }
        }
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out",
        "fade-out": "fade-out 150ms ease-in",
        "dialog-in": "dialog-in 240ms cubic-bezier(0.22, 1, 0.36, 1)",
        "sheet-in": "sheet-in 240ms cubic-bezier(0.22, 1, 0.36, 1)",
        "sheet-out": "sheet-out 150ms ease-in"
      }
    }
  },
  plugins: []
};

export default config;
