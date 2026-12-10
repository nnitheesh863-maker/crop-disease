import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Box, Leaf, Activity } from 'lucide-react';

/**
 * Interactive 3D Crop Hologram Showcase widget (mouse-tilted CSS 3D card +
 * live 3D Canvas rotating botanical canopy wireframe + spectral metrics).
 */
export default function Crop3DShowcase({ title = '3D Canopy Bio-Twin', subtitle = 'Real-Time Chlorophyll & NDVI Model' }) {
  const canvasRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = 320;
    const h = 210;
    canvas.width = w * 2;
    canvas.height = h * 2;
    ctx.scale(2, 2);

    // Parametric 3D double-leaf + orbital helix
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const r = t * 68;
        const y = 36 - k * 12 - Math.sin(t * Math.PI) * 26;
        const spread = Math.sin(t * Math.PI) * 18;
        pts.push({
          x: Math.cos(a) * r,
          y,
          z: Math.sin(a) * r,
          c: '#a3e635',
          sz: 2.2,
        });
        if (i > 1 && i < 14) {
          pts.push({
            x: Math.cos(a) * r - Math.sin(a) * spread,
            y: y + 5,
            z: Math.sin(a) * r + Math.cos(a) * spread,
            c: '#22c55e',
            sz: 1.6,
          });
          pts.push({
            x: Math.cos(a) * r + Math.sin(a) * spread,
            y: y + 5,
            z: Math.sin(a) * r - Math.cos(a) * spread,
            c: '#10b981',
            sz: 1.6,
          });
        }
      }
    }

    let angle = 0;
    let raf = 0;
    const render = () => {
      angle += 0.018;
      ctx.clearRect(0, 0, w, h);

      // Projected points
      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const proj = pts.map((p) => {
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y1 = p.y * 0.92 - z1 * 0.28;
        const scale = 240 / (240 + z1 + 85);
        return {
          sx: w / 2 + x1 * scale,
          sy: h / 2 + 10 + y1 * scale,
          scale,
          z: z1,
          c: p.c,
          sz: p.sz,
        };
      });
      proj.sort((a, b) => b.z - a.z);

      // Stem
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2 + 54);
      ctx.lineTo(w / 2, h / 2 - 48);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Base ring
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2 + 54, 72, 16, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Nodes
      for (const p of proj) {
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.sz * p.scale, 0, Math.PI * 2);
        ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0.3, Math.min(0.95, p.scale));
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 10, ry: nx * 12 });
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
      transition={{ type: 'spring', stiffness: 160, damping: 18 }}
      className="glass-card"
      style={{
        padding: 20,
        transformStyle: 'preserve-3d',
        perspective: 1000,
        background: 'linear-gradient(145deg, rgba(6, 30, 19, 0.82), rgba(4, 18, 12, 0.9))',
        borderColor: 'rgba(74, 222, 128, 0.35)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div>
          <div className="holo-pill" style={{ padding: '4px 10px', fontSize: 10.5, marginBottom: 6 }}>
            <Box size={12} />
            Live 3D Canopy Mesh
          </div>
          <h3 className="font-display" style={{ margin: 0, fontSize: 18, color: '#ecfdf5' }}>
            {title}
          </h3>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: 'rgba(34, 197, 94, 0.16)',
            border: '1px solid rgba(74, 222, 128, 0.35)',
            display: 'grid',
            placeItems: 'center',
            color: '#4ade80',
          }}
        >
          <Leaf size={19} />
        </div>
      </div>

      <canvas
        ref={canvasRef}
        style={{ width: '100%', maxWidth: 320, height: 200, display: 'block', margin: '0 auto' }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 8 }}>
        {[
          { k: 'CHLOROPHYLL', v: '550nm', c: '#4ade80' },
          { k: 'RED-EDGE', v: '705nm', c: '#a3e635' },
          { k: 'NIR REFLECT', v: '840nm', c: '#2dd4bf' },
        ].map((m) => (
          <div
            key={m.k}
            style={{
              padding: '7px 8px',
              borderRadius: 10,
              background: 'rgba(34, 197, 94, 0.08)',
              border: '1px solid rgba(74, 222, 128, 0.2)',
              textAlign: 'center',
            }}
          >
            <div className="font-mono" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
              <Activity size={9} style={{ verticalAlign: '-1px', marginRight: 3 }} />
              {m.k}
            </div>
            <div className="font-mono" style={{ fontSize: 12, fontWeight: 700, color: m.c, marginTop: 2 }}>
              {m.v}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
