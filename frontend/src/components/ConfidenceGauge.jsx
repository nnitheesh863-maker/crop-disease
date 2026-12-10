import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

/**
 * Animated SVG Radial Confidence Gauge with smooth count-up and glowing arc.
 */
export default function ConfidenceGauge({ value = 0, status = 'healthy', label = 'Confidence' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const [displayVal, setDisplayVal] = useState(0);

  useEffect(() => {
    let start = 0;
    const target = clamped;
    const duration = 700;
    const t0 = performance.now();
    let raf = 0;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayVal(start + (target - start) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const size = 148;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const isHealthy = status === 'healthy';
  const strokeColor = isHealthy ? '#22c55e' : '#f97316';
  const glowColor = isHealthy ? 'rgba(34,197,94,0.45)' : 'rgba(249,115,22,0.45)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id={`gauge-${status}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isHealthy ? '#4ade80' : '#fb923c'} />
              <stop offset="100%" stopColor={isHealthy ? '#38bdf8' : '#ef4444'} />
            </linearGradient>
          </defs>
          {/* Outer dashed decorative ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r + 4}
            fill="none"
            stroke="rgba(148,163,184,0.14)"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={stroke}
          />
          {/* Progress arc */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#gauge-${status})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{ filter: `drop-shadow(0 0 8px ${glowColor})` }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            className="font-display"
            style={{ fontSize: 28, fontWeight: 700, color: strokeColor, lineHeight: 1 }}
          >
            {displayVal.toFixed(1)}%
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}
