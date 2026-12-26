/** The patterns that Design & SEO offers, as masks: black is where the colour shows. */
const PATTERNS: Record<string, string> = {
  topography: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
  hexagons: `url("data:image/svg+xml,%3Csvg width='24' height='40' viewBox='0 0 24 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 40c5.523 0 10-4.477 10-10V10c0-5.523-4.477-10-10-10s-10 4.477-10 10v20c0 5.523 4.477 10 10 10z' fill='%23000000' fill-opacity='1' fill-rule='evenodd'/%3E%3C/svg%3E")`,
  texture: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='1'/%3E%3C/svg%3E")`,
  circuit: `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M50 50c0-5.523 4.477-10 10-10s10 4.477 10 10-4.477 10-10 10c0 5.523-4.477 10-10 10s-10-4.477-10-10 4.477-10 10-10zM10 10c0-5.523 4.477-10 10-10s10 4.477 10 10-4.477 10-10 10c0 5.523-4.477 10-10 10S0 25.523 0 20s4.477-10 10-10zm10 8c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8zm40 40c4.418 0 8-3.582 8-8s-3.582-8-8-8-8 3.582-8 8 3.582 8 8 8z' /%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
  cubes: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000000' fill-opacity='1' fill-rule='evenodd'%3E%3Cpath d='M0 40L40 0H20L0 20M40 40V20L20 40'/%3E%3C/g%3E%3C/svg%3E")`,
  dots: `radial-gradient(black 1px, transparent 1px)`,
};

/** Slider to opacity. The curve keeps the fainter half usable: 55 gives 0.7. */
const gridOpacity = (intensity: number) =>
  Math.round(Math.pow(Math.min(100, Math.max(0, intensity)) / 100, 0.6) * 100) / 100;

/** The colour names of Design & SEO, as OKLCH hues. */
const HUES: Record<string, number> = {
  blue: 255,
  lime: 125,
  cyan: 210,
  purple: 300,
  rose: 15,
  emerald: 160,
  orange: 50,
  amber: 75,
  indigo: 275,
  teal: 185,
  pink: 350,
  slate: 260,
};

/**
 * A quiet texture behind the first screen. It fades out before the first
 * section, so no paragraph ever stands on it.
 *
 * Its pattern, colour and strength come from Design & SEO in the CMS.
 */
export default function GridBackground({
  pattern,
  color,
  intensity = 55,
}: {
  pattern?: string | null;
  color?: string | null;
  /** 0 to 100. Zero removes it. */
  intensity?: number;
}) {
  const mask = PATTERNS[pattern ?? ''];
  return (
    <div className="hero-grid" aria-hidden style={{ opacity: gridOpacity(intensity) }}>
      <div
        className={mask ? 'hero-grid-pattern' : 'hero-grid-lines'}
        style={
          {
            '--grid-hue': HUES[color ?? ''] ?? HUES.blue,
            ...(mask && {
              maskImage: mask,
              WebkitMaskImage: mask,
              ...(pattern === 'dots' && { maskSize: '24px 24px', WebkitMaskSize: '24px 24px' }),
            }),
          } as React.CSSProperties
        }
      />
    </div>
  );
}
