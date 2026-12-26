'use client';

import { useEffect, useState } from 'react';
import { motion, useMotionValue, useScroll, useTransform, type MotionValue } from 'framer-motion';

interface GridBackgroundProps {
  className?: string;
  svgColor?: string;
  overlayOpacity?: number;
}

// Color name to hue mapping
const colorHues: Record<string, number> = {
  blue: 210,
  lime: 75,
  cyan: 180,
  purple: 270,
  rose: 350,
  emerald: 150,
  orange: 30,
  amber: 45,
  indigo: 240,
  teal: 170,
  pink: 330,
  slate: 215,
};

// Get hue rotation needed to shift lime (75) to target hue
function getHueRotation(targetHue: number): number {
  return targetHue - 75;
}

/** A pointer axis, scaled to how far one layer should move with it. */
function useScaled(value: MotionValue<number>, factor: number) {
  return useTransform(value, (v) => v * factor);
}

export default function GridBackground({
  className = '',
  svgColor = 'blue',
  overlayOpacity = 30
}: GridBackgroundProps) {
  // Motion values, not state: they move the layers without a React render for
  // every pixel the pointer travels.
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  // Starts true so a phone never sets up the desktop parallax first.
  const [isMobile, setIsMobile] = useState(true);
  const { scrollY } = useScroll();

  // Parallax transforms
  const y1 = useTransform(scrollY, [0, 3000], [0, -100]);
  const y2 = useTransform(scrollY, [0, 3000], [0, -50]);
  const scale = useTransform(scrollY, [0, 2000], [1, 1.05]);
  const rotate = useTransform(scrollY, [0, 5000], [0, 2]);

  const gridX = useScaled(mouseX, 0.3);
  const orbs = [
    { x: useScaled(mouseX, 0.5), y: useScaled(mouseY, 0.5) },
    { x: useScaled(mouseX, -0.3), y: useScaled(mouseY, -0.3) },
    { x: useScaled(mouseX, 0.2), y: useScaled(mouseY, 0.2) },
  ];

  // Check for mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Mouse parallax effect - disabled on mobile for performance
  useEffect(() => {
    if (isMobile) return;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set((e.clientX / window.innerWidth - 0.5) * 15);
      mouseY.set((e.clientY / window.innerHeight - 0.5) * 15);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isMobile, mouseX, mouseY]);

  const targetHue = colorHues[svgColor] || 210;
  const hueRotation = getHueRotation(targetHue);
  const overlayOpacityDecimal = overlayOpacity / 100;

  return (
    <div className={`fixed inset-0 overflow-hidden pointer-events-none -z-10 ${className}`}>
      {/* Base background */}
      <div className="absolute inset-0 bg-gradient-to-b from-white via-slate-50/20 to-white" />

      {/* Main SVG Grid Pattern with parallax */}
      <motion.div
        className="absolute inset-0"
        style={{
          y: isMobile ? 0 : y1,
          scale: isMobile ? 1 : scale,
          rotate: isMobile ? 0 : rotate,
          x: isMobile ? 0 : gridX,
        }}
      >
        <div
          className="absolute inset-0 w-full h-full"
          style={{
            backgroundImage: `url('/grid-pattern.svg')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: 0.7,
            filter: `hue-rotate(${hueRotation}deg) saturate(1.3)`,
          }}
        />
      </motion.div>

      {/* Secondary subtle grid overlay */}
      <motion.div
        className="absolute inset-0"
        style={{ y: isMobile ? 0 : y2, scale: isMobile ? 1 : scale }}
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgb(var(--p-300) / 0.06) 1px, transparent 1px),
              linear-gradient(to bottom, rgb(var(--p-300) / 0.06) 1px, transparent 1px)
            `,
            backgroundSize: '80px 80px',
          }}
        />
      </motion.div>

      {/* Gradient fade for content readability - controlled by settings */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, rgba(255,255,255,${overlayOpacityDecimal * 0.8}) 0%, rgba(255,255,255,${overlayOpacityDecimal * 0.3}) 50%, rgba(255,255,255,${overlayOpacityDecimal}) 100%)`
        }}
      />

      {/* Floating orbs with mouse parallax - hidden on mobile for performance */}
      {!isMobile && (
        <>
          <motion.div
            className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full blur-3xl"
            style={{
              ...orbs[0],
              backgroundColor: 'rgb(var(--p-200) / 0.2)',
            }}
          />
          <motion.div
            className="absolute top-1/3 -left-40 w-[500px] h-[500px] rounded-full blur-3xl"
            style={{
              ...orbs[1],
              backgroundColor: 'rgb(var(--p-100) / 0.25)',
            }}
          />
          <motion.div
            className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full blur-3xl"
            style={{
              ...orbs[2],
              backgroundColor: 'rgb(var(--p-300) / 0.12)',
            }}
          />
        </>
      )}
    </div>
  );
}
