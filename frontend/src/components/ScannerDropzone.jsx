import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, ScanLine, Sparkles, Leaf, Cpu } from 'lucide-react';
import { generateSampleLeafFile } from '../services/api';

const TELEMETRY_STEPS = [
  'Normalizing RGB + Pseudo-NIR Bands…',
  'Computing Vegetation Vigor & Cloud Mask…',
  'Segmenting Chlorotic & Necrotic Lesions…',
  'Running Disease Classification Matrix…',
];

export default function ScannerDropzone({
  file,
  previewUrl,
  analyzing,
  onSelectFile,
  onAnalyze,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState('');

  const handleFiles = (files) => {
    const f = files?.[0];
    if (f) onSelectFile(f);
  };

  const handleSample = async (kind) => {
    setLoadingSample(kind);
    try {
      const sampleFile = await generateSampleLeafFile(kind);
      onSelectFile(sampleFile);
    } finally {
      setLoadingSample('');
    }
  };

  return (
    <div className="glass-card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <div className="holo-pill" style={{ marginBottom: 8 }}>
            <span className="pulse-dot" />
            Multispectral Leaf & Canopy Scanner
          </div>
          <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>
            Upload Specimen or Satellite Tile
          </h2>
        </div>

        {/* 1-Click Synthetic Sample Leaf Presets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 4 }}>
            <Sparkles size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Quick Samples:
          </span>
          {[
            { id: 'healthy', label: 'Healthy', color: '#22c55e' },
            { id: 'rust', label: 'Rust', color: '#f97316' },
            { id: 'blight', label: 'Leaf Blight', color: '#eab308' },
            { id: 'mildew', label: 'Mildew', color: '#a855f7' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={analyzing || !!loadingSample}
              onClick={() => handleSample(s.id)}
              className="btn-ghost"
              style={{
                padding: '6px 10px',
                fontSize: 12,
                borderColor: 'rgba(148,163,184,0.22)',
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }} />
              {loadingSample === s.id ? 'Generating…' : s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Drop Area */}
      <motion.div
        whileHover={!analyzing ? { scale: 1.005 } : undefined}
        onClick={() => !analyzing && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        style={{
          position: 'relative',
          minHeight: 240,
          borderRadius: 18,
          border: `2px dashed ${dragging ? '#22c55e' : 'rgba(56, 189, 248, 0.28)'}`,
          background: dragging
            ? 'rgba(34, 197, 94, 0.09)'
            : 'radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.08), rgba(5, 9, 20, 0.72))',
          display: 'grid',
          placeItems: 'center',
          padding: 20,
          cursor: analyzing ? 'wait' : 'pointer',
          overflow: 'hidden',
          transition: 'border-color 0.2s ease, background 0.2s ease',
        }}
      >
        {/* Glowing HUD Corner Brackets */}
        {[
          { top: 10, left: 10, borderTop: '2px solid #22c55e', borderLeft: '2px solid #22c55e' },
          { top: 10, right: 10, borderTop: '2px solid #38bdf8', borderRight: '2px solid #38bdf8' },
          { bottom: 10, left: 10, borderBottom: '2px solid #38bdf8', borderLeft: '2px solid #38bdf8' },
          { bottom: 10, right: 10, borderBottom: '2px solid #22c55e', borderRight: '2px solid #22c55e' },
        ].map((pos, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              width: 18,
              height: 18,
              borderRadius: 2,
              opacity: 0.75,
              pointerEvents: 'none',
              ...pos,
            }}
          />
        ))}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />

        {!previewUrl ? (
          <div style={{ textAlign: 'center', maxWidth: 400 }}>
            <motion.div
              animate={{ y: [-4, 4, -4] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                margin: '0 auto 14px',
                display: 'grid',
                placeItems: 'center',
                background: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(56,189,248,0.2))',
                border: '1px solid rgba(74,222,128,0.35)',
                color: '#4ade80',
              }}
            >
              <UploadCloud size={30} />
            </motion.div>
            <div className="font-display" style={{ fontSize: 17, fontWeight: 600, marginBottom: 6 }}>
              Drop crop leaf or aerial imagery here
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Supports PNG, JPG, WEBP, GeoTIFF • Max 16 MB • Or choose a quick sample above
            </div>
          </div>
        ) : (
          <div style={{ position: 'relative', width: '100%', display: 'grid', placeItems: 'center' }}>
            <img
              src={previewUrl}
              alt="Selected crop preview"
              style={{
                maxHeight: 280,
                maxWidth: '100%',
                borderRadius: 14,
                objectFit: 'contain',
                boxShadow: '0 14px 40px rgba(0,0,0,0.5)',
              }}
            />

            {/* Live Laser Scan Sweep during analysis */}
            <AnimatePresence>
              {analyzing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 14,
                    background: 'rgba(4, 10, 24, 0.56)',
                    backdropFilter: 'blur(2px)',
                    display: 'grid',
                    placeItems: 'center',
                    overflow: 'hidden',
                  }}
                >
                  <div className="scan-grid-overlay" />
                  <div className="scan-beam" />
                  <div
                    style={{
                      position: 'relative',
                      zIndex: 6,
                      padding: '14px 20px',
                      borderRadius: 14,
                      background: 'rgba(7, 13, 29, 0.9)',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      textAlign: 'center',
                      boxShadow: '0 0 30px rgba(56,189,248,0.25)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#38bdf8', fontWeight: 600, fontSize: 14 }}>
                      <Cpu size={16} />
                      <span>Spectral CNN Pipeline Active</span>
                    </div>
                    <div className="font-mono" style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
                      {TELEMETRY_STEPS[Math.floor(Date.now() / 700) % TELEMETRY_STEPS.length]}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </motion.div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-muted)' }}>
          <Leaf size={15} color="#4ade80" />
          <span>{file ? `${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'No specimen selected'}</span>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={!file || analyzing}
          onClick={onAnalyze}
          style={{ minWidth: 210 }}
        >
          <ScanLine size={18} />
          {analyzing ? 'Scanning Spectral Bands…' : 'Run AI & NDVI Analysis'}
        </button>
      </div>
    </div>
  );
}
