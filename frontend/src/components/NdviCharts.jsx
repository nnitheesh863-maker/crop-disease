import { useState } from 'react';
import { motion } from 'framer-motion';

/**
 * Interactive animated NDVI Histogram + Spectral Scale Meter + Class Probabilities.
 */
export function NdviHistogram({ histogram = [], mean = 0 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(1, ...histogram);

  const barColor = (idx) => {
    const binCenter = -0.95 + idx * 0.1;
    if (binCenter < -0.05) return '#fb7185';
    if (binCenter < 0.15) return '#f59e0b';
    if (binCenter < 0.38) return '#38bdf8';
    return '#22c55e';
  };

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>
          NDVI Spectral Distribution (-1.0 to +1.0)
        </span>
        <span className="font-mono" style={{ fontSize: 12, color: '#4ade80' }}>
          {hoverIdx !== null
            ? `Bin [${(-1 + hoverIdx * 0.1).toFixed(1)}, ${(-0.9 + hoverIdx * 0.1).toFixed(1)}]: ${histogram[hoverIdx]} px`
            : `Mean: ${Number(mean).toFixed(3)}`}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, histogram.length)}, 1fr)`,
          gap: 4,
          height: 150,
          alignItems: 'end',
          padding: '12px 10px 6px',
          borderRadius: 14,
          background: 'rgba(5, 10, 24, 0.72)',
          border: '1px solid rgba(148,163,184,0.14)',
        }}
      >
        {histogram.map((val, i) => {
          const pct = Math.max(4, (val / maxVal) * 100);
          const color = barColor(i);
          const isHovered = hoverIdx === i;
          return (
            <div
              key={i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{
                height: '100%',
                display: 'flex',
                alignItems: 'flex-end',
                cursor: 'pointer',
              }}
            >
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${pct}%` }}
                transition={{ duration: 0.65, delay: i * 0.02, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  width: '100%',
                  borderRadius: '4px 4px 2px 2px',
                  background: color,
                  opacity: hoverIdx === null || isHovered ? 0.92 : 0.42,
                  boxShadow: isHovered ? `0 0 14px ${color}` : 'none',
                  transition: 'opacity 0.15s ease',
                }}
              />
            </div>
          );
        })}
      </div>

      <div
        className="font-mono"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          color: 'var(--text-muted)',
          marginTop: 6,
          paddingInline: 4,
        }}
      >
        <span>-1.0 Barren</span>
        <span>0.0 Stressed</span>
        <span>+0.4 Moderate</span>
        <span>+1.0 Dense</span>
      </div>
    </div>
  );
}

export function NdviScaleMeter({ mean = 0, zones = {} }) {
  const clamped = Math.max(-1, Math.min(1, Number(mean) || 0));
  const markerPct = ((clamped + 1) / 2) * 100;

  const zoneList = [
    { key: 'healthy_dense', label: 'Dense Canopy', color: '#22c55e', val: zones.healthy_dense ?? 0 },
    { key: 'moderate', label: 'Moderate', color: '#38bdf8', val: zones.moderate ?? 0 },
    { key: 'stressed', label: 'Stressed', color: '#f59e0b', val: zones.stressed ?? 0 },
    { key: 'barren_cloud', label: 'Necrotic / Soil', color: '#fb7185', val: zones.barren_cloud ?? 0 },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Vegetation Vigor Index</span>
          <span className="font-mono" style={{ fontSize: 13, color: '#38bdf8' }}>
            {clamped >= 0 ? `+${clamped.toFixed(3)}` : clamped.toFixed(3)}
          </span>
        </div>
        <div
          style={{
            position: 'relative',
            height: 12,
            borderRadius: 999,
            background: 'linear-gradient(90deg, #fb7185 0%, #f59e0b 45%, #38bdf8 68%, #22c55e 100%)',
            boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.45)',
          }}
        >
          <motion.div
            initial={{ left: '50%' }}
            animate={{ left: `${markerPct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 16 }}
            style={{
              position: 'absolute',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: '#ffffff',
              border: '3px solid #050914',
              boxShadow: '0 0 12px rgba(255,255,255,0.8)',
            }}
          />
        </div>
      </div>

      {/* Zone breakdown pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {zoneList.map((z) => (
          <div
            key={z.key}
            style={{
              padding: '8px 10px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(148,163,184,0.12)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12,
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#cbd5e1' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: z.color }} />
              {z.label}
            </span>
            <span className="font-mono" style={{ fontWeight: 600, color: z.color }}>
              {Number(z.val).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProbabilityBars({ probabilities = {}, activeDisease = '' }) {
  const entries = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>
        Neural Class Confidence Matrix
      </div>
      {entries.map(([name, prob], idx) => {
        const isTop = name === activeDisease;
        const barBg = isTop
          ? name === 'Healthy'
            ? 'linear-gradient(90deg, #22c55e, #38bdf8)'
            : 'linear-gradient(90deg, #f97316, #ef4444)'
          : 'rgba(148, 163, 184, 0.32)';
        return (
          <div key={name}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: isTop ? '#f8fafc' : 'var(--text-muted)', fontWeight: isTop ? 600 : 400 }}>
                {name}
              </span>
              <span className="font-mono" style={{ color: isTop ? '#4ade80' : 'var(--text-muted)' }}>
                {Number(prob).toFixed(1)}%
              </span>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(2, prob))}%` }}
                transition={{ duration: 0.7, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  height: '100%',
                  borderRadius: 999,
                  background: barBg,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
