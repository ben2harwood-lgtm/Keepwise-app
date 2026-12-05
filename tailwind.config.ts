import type { Config } from "tailwindcss";

/**
 * Tailwind is on the stack (utilities available to new components) but its
 * preflight reset is DISABLED: brand.css carries its own reset. Every value
 * below points at a CSS variable from `app/tokens.css` (Liquid Glass), so
 * utilities follow light and dark mode automatically. Never add raw colours here.
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx,mdx}",
    "./components/**/*.{ts,tsx,mdx}",
    "./content/**/*.{md,mdx}",
  ],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        kw: {
          bg: "var(--kw-color-bg)",
          "bg-raised": "var(--kw-color-bg-raised)",
          surface: "var(--kw-color-surface)",
          "surface-2": "var(--kw-color-surface-2)",
          sunken: "var(--kw-color-surface-sunken)",
          strong: "var(--kw-color-text-strong)",
          text: "var(--kw-color-text)",
          muted: "var(--kw-color-text-muted)",
          subtle: "var(--kw-color-text-subtle)",
          "on-accent": "var(--kw-color-text-on-accent)",
          border: "var(--kw-color-border)",
          "border-strong": "var(--kw-color-border-strong)",
          accent: "var(--kw-color-accent)",
          "accent-hover": "var(--kw-color-accent-hover)",
          "accent-soft": "var(--kw-color-accent-soft)",
          "accent-tint": "var(--kw-color-accent-tint)",
          link: "var(--kw-color-link)",
          highlight: "var(--kw-color-highlight)",
          "highlight-soft": "var(--kw-color-highlight-soft)",
          info: "var(--kw-color-info)",
          "info-soft": "var(--kw-color-info-soft)",
          caution: "var(--kw-color-caution)",
          "caution-soft": "var(--kw-color-caution-soft)",
          urgent: "var(--kw-color-urgent)",
          "urgent-soft": "var(--kw-color-urgent-soft)",
          mark: "var(--kw-color-mark)",
          glass: "var(--kw-glass-bg)",
        },
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        ink: "var(--ink)",
        text: "var(--text)",
        muted: "var(--muted)",
        line: "var(--line)",
        taupe: "var(--taupe)",
        emergency: "var(--emergency)",
      },
      borderRadius: {
        "kw-xs": "var(--kw-radius-xs)",
        "kw-sm": "var(--kw-radius-sm)",
        "kw-md": "var(--kw-radius-md)",
        "kw-lg": "var(--kw-radius-lg)",
        "kw-xl": "var(--kw-radius-xl)",
      },
      boxShadow: {
        "kw-1": "var(--kw-shadow-1)",
        "kw-2": "var(--kw-shadow-2)",
        "kw-3": "var(--kw-shadow-3)",
      },
      transitionDuration: {
        "kw-fast": "var(--kw-duration-fast)",
        kw: "var(--kw-duration)",
        "kw-slow": "var(--kw-duration-slow)",
      },
      transitionTimingFunction: {
        kw: "var(--kw-ease)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
  plugins: [],
};

export default config;
