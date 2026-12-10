import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Box, Leaf, Activity, Sparkles } from 'lucide-react';

const PALETTES = {
  vibrant: {
    label: 'Lush Bio-3D',
    stemTop: '#a3e635',
    stemBot: '#15803d',
    vein: '#fef08a',
    crown: ['#facc15', '#84cc16', '#4ade80'],
    leafStopA: '#065f46',
    leafStopB: '#22c55e',
    leafStopC: '#a3e635',
    soilRim: '#2dd4bf',
    particles: ['#4ade80', '#a3e635', '#facc15', '#2dd4bf', '#34d399'],
  },
  ndvi: {
    label: 'NDVI Thermal',
    stemTop: '#4ade80',
    stemBot: '#0f766e',
    vein: '#67e8f9',
    crown: ['#38bdf8', '#22c55e', '#a3e635'],
    leafStopA: '#0ea5e9',
    leafStopB: '#10b981',
    leafStopC: '#fde047',
    soilRim: '#f59e0b',
    particles: ['#38bdf8', '#4ade80', '#fde047', '#fb923c', '#2dd4bf'],
  },
};

/**
 * Interactive Colorful 3D Crop Model Showcase:
 * - Shaded 3D multi-leaf canopy with directional lighting & curved quad meshes
 * - Golden-lime apical crown & glowing leaf midrib veins
 * - Orbiting multi-colored chlorophyll & spectral particles
 * - Mouse-reactive 3D tilt + switchable color shaders
 */
export default function Crop3DShowcase({
  title = '3D Crop Bio-Twin',
  subtitle = 'Shaded chlorophyll & multispectral canopy model',
  height = 240,
}) {
  const canvasRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [paletteKey, setPaletteKey] = useState('vibrant');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = 360;
    const h = height;
    canvas.width = w * 2;
    canvas.height = h * 2;
    ctx.scale(2, 2);

    const pal = PALETTES[paletteKey];

    // Build 8 spiraling 3D leaves with curved midrib + left/right blade edges
    const leafDefs = [];
    const totalLeaves = 8;
    for (let i = 0; i < totalLeaves; i++) {
      const tier = i / (totalLeaves - 1);
      const angle = i * 2.39996; // Golden angle phyllotaxis for natural 3D spiral
      const baseY = 58 - tier * 102;
      const length = 86 - Math.abs(tier - 0.35) * 42;
      const maxWidth = 22 - tier * 7;
      const droop = 22 + (1 - tier) * 14;
      const segments = 10;

      const mid = [];
      const left = [];
      const right = [];
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const r = t * length;
        const lift = Math.sin(t * Math.PI * 0.85) * 28 - t * t * droop;
        const width = Math.sin(Math.pow(t, 0.72) * Math.PI) * maxWidth;
        const cx = Math.cos(angle) * r;
        const cz = Math.sin(angle) * r;
        const cy = baseY - lift;

        const nx = -Math.sin(angle);
        const nz = Math.cos(angle);
        // Subtle 3D curl on leaf edges
        const edgeDrop = width * 0.18;

        mid.push({ x: cx, y: cy, z: cz, t });
        left.push({ x: cx + nx * width, y: cy + edgeDrop, z: cz + nz * width, t });
        right.push({ x: cx - nx * width, y: cy + edgeDrop, z: cz - nz * width, t });
      }
      leafDefs.push({ mid, left, right, hueShift: i });
    }

    // Apical golden-emerald crop grain/bud cluster at stem top
    const crownSeeds = Array.from({ length: 14 }, (_, i) => {
      const a = i * 2.39996;
      const r = 3 + (i % 4) * 3.2;
      return {
        x: Math.cos(a) * r,
        y: -58 - i * 1.8,
        z: Math.sin(a) * r,
        r: 3.4 - i * 0.12,
        c: pal.crown[i % pal.crown.length],
      };
    });

    const spores = Array.from({ length: 30 }, (_, i) => ({
      angle: (i / 30) * Math.PI * 2,
      radius: 56 + (i % 5) * 15,
      y: -62 + ((i * 19) % 130),
      speed: 0.35 + (i % 4) * 0.18,
      size: 1.8 + (i % 3) * 0.8,
      color: pal.particles[i % pal.particles.length],
    }));

    const cx = w / 2;
    const cy = h / 2 + 12;
    const fov = 285;
    let rot = 0;
    let raf = 0;

    const project = (x, y, z, ry) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      const rx = 0.26;
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const scale = fov / (fov + z2 + 95);
      return { sx: cx + x1 * scale, sy: cy + y2 * scale, scale, z: z2 };
    };

    const draw = () => {
      rot += 0.017;
      ctx.clearRect(0, 0, w, h);

      // Rich glowing pedestal aura
      const aura = ctx.createRadialGradient(cx, cy + 62, 6, cx, cy + 62, 108);
      aura.addColorStop(0, 'rgba(34, 197, 94, 0.42)');
      aura.addColorStop(0.5, 'rgba(45, 212, 191, 0.16)');
      aura.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 62, 108, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Concentric holographic soil rings
      [34, 62, 92].forEach((rad, idx) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy + 62, rad, rad * 0.27, 0, 0, Math.PI * 2);
        ctx.strokeStyle = idx === 1 ? pal.soilRim : 'rgba(74, 222, 128, 0.35)';
        ctx.globalAlpha = 0.55 - idx * 0.12;
        ctx.lineWidth = idx === 0 ? 1.6 : 1.1;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // 3D Stem
      const sBot = project(0, 62, 0, rot);
      const sTop = project(0, -68, 0, rot);
      const stemG = ctx.createLinearGradient(sBot.sx, sBot.sy, sTop.sx, sTop.sy);
      stemG.addColorStop(0, pal.stemBot);
      stemG.addColorStop(1, pal.stemTop);
      ctx.beginPath();
      ctx.moveTo(sBot.sx, sBot.sy);
      ctx.lineTo(sTop.sx, sTop.sy);
      ctx.strokeStyle = stemG;
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Depth-sort 3D leaves
      const mappedLeaves = leafDefs.map((leaf) => {
        const mid = leaf.mid.map((p) => project(p.x, p.y, p.z, rot));
        const left = leaf.left.map((p) => project(p.x, p.y, p.z, rot));
        const right = leaf.right.map((p) => project(p.x, p.y, p.z, rot));
        const avgZ = mid.reduce((a, b) => a + b.z, 0) / mid.length;
        return { mid, left, right, avgZ };
      });
      mappedLeaves.sort((a, b) => b.avgZ - a.avgZ);

      for (const leaf of mappedLeaves) {
        const { mid, left, right } = leaf;
        const basePt = mid[0];
        const tipPt = mid[mid.length - 1];

        // Shaded 3D leaf gradient from stem to tip
        const leafGrad = ctx.createLinearGradient(basePt.sx, basePt.sy, tipPt.sx, tipPt.sy);
        leafGrad.addColorStop(0, pal.leafStopA);
        leafGrad.addColorStop(0.55, pal.leafStopB);
        leafGrad.addColorStop(1, pal.leafStopC);

        ctx.beginPath();
        ctx.moveTo(basePt.sx, basePt.sy);
        for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].sx, left[i].sy);
        ctx.lineTo(tipPt.sx, tipPt.sy);
        for (let i = right.length - 1; i >= 1; i--) ctx.lineTo(right[i].sx, right[i].sy);
        ctx.closePath();

        ctx.globalAlpha = 0.86;
        ctx.fillStyle = leafGrad;
        ctx.fill();

        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = 'rgba(236, 253, 245, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Lateral veins
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = pal.vein;
        ctx.lineWidth = 0.8;
        for (let i = 2; i < mid.length - 1; i += 2) {
          ctx.beginPath();
          ctx.moveTo(mid[i].sx, mid[i].sy);
          ctx.lineTo(left[i].sx, left[i].sy);
          ctx.moveTo(mid[i].sx, mid[i].sy);
          ctx.lineTo(right[i].sx, right[i].sy);
          ctx.stroke();
        }

        // Bright midrib vein
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        mid.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
        ctx.strokeStyle = pal.vein;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Apical colorful grain/flower crown
      const projCrown = crownSeeds
        .map((s) => ({ ...project(s.x, s.y, s.z, rot), r: s.r, c: s.c }))
        .sort((a, b) => b.z - a.z);
      for (const s of projCrown) {
        ctx.beginPath();
        ctx.arc(s.sx, s.sy, Math.max(1.5, s.r * s.scale), 0, Math.PI * 2);
        ctx.fillStyle = s.c;
        ctx.fill();
      }

      // Orbiting multi-colored chlorophyll & spectral fireflies
      for (const sp of spores) {
        const a = sp.angle + rot * sp.speed;
        const x = Math.cos(a) * sp.radius;
        const z = Math.sin(a) * sp.radius;
        const pt = project(x, sp.y + Math.sin(rot * 2 + sp.angle) * 7, z, 0);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(1.2, sp.size * pt.scale), 0, Math.PI * 2);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0.3, Math.min(0.95, pt.scale));
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [paletteKey, height]);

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
        background:
          'radial-gradient(circle at 50% 20%, rgba(34, 197, 94, 0.18), rgba(4, 20, 13, 0.92))',
        borderColor: 'rgba(74, 222, 128, 0.38)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
        <div>
          <div className="holo-pill" style={{ padding: '4px 10px', fontSize: 10.5, marginBottom: 6 }}>
            <Box size={12} />
            Colorful 3D Crop Model
          </div>
          <h3 className="font-display" style={{ margin: 0, fontSize: 18, color: '#ecfdf5' }}>
            {title}
          </h3>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>

        {/* Shader Palette Switcher */}
        <div style={{ display: 'flex', gap: 5 }}>
          {Object.entries(PALETTES).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPaletteKey(key)}
              className="btn-ghost"
              style={{
                padding: '5px 9px',
                fontSize: 11,
                borderColor: paletteKey === key ? '#a3e635' : undefined,
                background: paletteKey === key ? 'rgba(34,197,94,0.22)' : undefined,
                color: paletteKey === key ? '#ecfdf5' : undefined,
              }}
            >
              <Sparkles size={11} color="#a3e635" />
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          maxWidth: 360,
          aspectRatio: `360 / ${height}`,
          height: 'auto',
          display: 'block',
          margin: '0 auto',
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 6 }}>
        {[
          { k: 'CHLOROPHYLL', v: '550nm', c: '#4ade80' },
          { k: 'CAROTENOID', v: '480nm', c: '#facc15' },
          { k: 'NIR CANOPY', v: '840nm', c: '#2dd4bf' },
        ].map((m) => (
          <div
            key={m.k}
            style={{
              padding: '7px 8px',
              borderRadius: 10,
              background: 'rgba(34, 197, 94, 0.09)',
              border: '1px solid rgba(74, 222, 128, 0.24)',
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
