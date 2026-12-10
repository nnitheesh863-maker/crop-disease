import { useState } from 'react';
import { Layers, Sparkles, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';

/**
 * Interactive Before/After Spectral Image Comparison Slider.
 * Lets the user scrub between Original RGB, NDVI False-Color Heatmap,
 * and AI Lesion Contour Overlay.
 */
export default function SpectralCompareSlider({
  originalSrc,
  heatmapSrc,
  lesionSrc,
}) {
  const [split, setSplit] = useState(52);
  const [overlayMode, setOverlayMode] = useState('heatmap');

  const compareSrc = overlayMode === 'lesion' && lesionSrc ? lesionSrc : heatmapSrc || originalSrc;
  const activeLabel =
    overlayMode === 'lesion' ? 'AI Lesion Contours' : 'NDVI Spectral Map';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
          <Layers size={16} color="#38bdf8" />
          <span>Interactive Spectral Lens</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => setOverlayMode('heatmap')}
            className="btn-ghost"
            style={{
              padding: '6px 12px',
              fontSize: 12,
              borderColor: overlayMode === 'heatmap' ? '#22c55e' : undefined,
              background: overlayMode === 'heatmap' ? 'rgba(34,197,94,0.16)' : undefined,
            }}
          >
            <Sparkles size={13} />
            NDVI Heatmap
          </button>
          <button
            type="button"
            onClick={() => setOverlayMode('lesion')}
            className="btn-ghost"
            style={{
              padding: '6px 12px',
              fontSize: 12,
              borderColor: overlayMode === 'lesion' ? '#f97316' : undefined,
              background: overlayMode === 'lesion' ? 'rgba(249,115,22,0.16)' : undefined,
            }}
          >
            <SlidersHorizontal size={13} />
            Lesion Stress
          </button>
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '4 / 3',
          maxHeight: 330,
          borderRadius: 16,
          overflow: 'hidden',
          border: '1px solid rgba(148,163,184,0.2)',
          background: '#050914',
          userSelect: 'none',
        }}
      >
        {/* Base Layer: Original RGB */}
        <img
          src={originalSrc}
          alt="Original crop specimen"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />

        {/* Clipped Layer: Spectral Overlay */}
        {compareSrc && (
          <motion.img
            key={overlayMode}
            initial={{ opacity: 0.6 }}
            animate={{ opacity: 1 }}
            src={compareSrc}
            alt={activeLabel}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              clipPath: `inset(0 ${100 - split}% 0 0)`,
            }}
          />
        )}

        {/* Split Divider Line */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${split}%`,
            width: 2,
            background: '#38bdf8',
            boxShadow: '0 0 14px #38bdf8',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              width: 30,
              height: 30,
              borderRadius: '50%',
              background: '#0b132b',
              border: '2px solid #38bdf8',
              display: 'grid',
              placeItems: 'center',
              color: '#38bdf8',
              fontSize: 12,
              fontWeight: 700,
              boxShadow: '0 0 16px rgba(56,189,248,0.6)',
            }}
          >
            ⇄
          </div>
        </div>

        {/* Corner Badges */}
        <span
          className="font-mono"
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            padding: '4px 8px',
            borderRadius: 8,
            fontSize: 11,
            background: 'rgba(5, 9, 20, 0.78)',
            border: '1px solid rgba(56,189,248,0.4)',
            color: '#7dd3fc',
          }}
        >
          {activeLabel}
        </span>
        <span
          className="font-mono"
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            padding: '4px 8px',
            borderRadius: 8,
            fontSize: 11,
            background: 'rgba(5, 9, 20, 0.78)',
            border: '1px solid rgba(148,163,184,0.3)',
            color: '#e2e8f0',
          }}
        >
          Original RGB
        </span>

        {/* Invisible Range Scrubber */}
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Spectral overlay comparison slider"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0,
            cursor: 'ew-resize',
            margin: 0,
          }}
        />
      </div>
    </div>
  );
}
