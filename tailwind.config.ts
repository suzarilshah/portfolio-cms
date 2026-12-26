import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // The public page. The values are in tokens.css.
        paper: 'var(--color-paper)',
        surface: 'var(--color-surface)',
        ink: 'var(--color-ink)',
        body: 'var(--color-body)',
        muted: 'var(--color-muted)',
        rule: { DEFAULT: 'var(--color-rule)', strong: 'var(--color-rule-strong)' },
        accent: { DEFAULT: 'var(--color-accent)', soft: 'var(--color-accent-soft)' },
        // The accent scale, set by `data-accent` in globals.css.
        primary: Object.fromEntries(
          [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((step) => [
            step,
            `rgb(var(--p-${step}) / <alpha-value>)`,
          ])
        ),
      },
      fontFamily: {
        sans: ['var(--font-schibsted)', 'system-ui', 'sans-serif'],
        display: ['var(--font-schibsted)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'Consolas', 'Monaco', 'monospace'],
      },
      fontSize: {
        display: ['var(--text-display)', { lineHeight: '1.04', letterSpacing: '-0.03em' }],
        title: ['var(--text-title)', { lineHeight: '1.12', letterSpacing: '-0.02em' }],
        heading: ['var(--text-heading)', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
        lead: ['var(--text-lead)', { lineHeight: '1.5' }],
        note: ['var(--text-note)', { lineHeight: '1.5' }],
      },
      borderRadius: { media: 'var(--radius-media)', panel: 'var(--radius-panel)' },
      boxShadow: { float: 'var(--shadow-float)' },
      transitionTimingFunction: { out: 'var(--ease-out)' },
    },
  },
  plugins: [],
};

export default config;
