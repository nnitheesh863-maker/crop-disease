import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sprout, Sparkles } from 'lucide-react';

const BOOT_STEPS = [
  'Generating 3D Botanical Canopy Mesh…',
  'Calibrating Chlorophyll & NIR Spectral Matrix…',
  'Connecting MongoDB Atlas & Neural Engine…',
  'Launching AgroVision Green Studio…',
];

/**
 * Full-screen 3D Crop Model Loading Experience:
 * - Real-time HTML5 Canvas 3D perspective projection of a multi-leaf crop plant
 *   with rotating chlorophyll particles and vertical laser scan plane
 * - CSS 3D gyroscope orbital rings
 * - Animated progress bar & telemetry readout
 */
export default function Loading3DCropScreen({ onComplete, message }) {
  const canvasRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1800;
    let raf = 0;

    const tickProgress = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 2.2);
      setProgress(Math.round(eased * 100));
      setStepIdx(Math.min(BOOT_STEPS.length - 1, Math.floor(eased * BOOT_STEPS.length)));
      if (p < 1) {
        raf = requestAnimationFrame(tickProgress);
      } else if (onComplete) {
        setTimeout(onComplete, 220);
      }
    };
    raf = requestAnimationFrame(tickProgress);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = 340;
    canvas.width = size * 2;
    canvas.height = size * 2;
    ctx.scale(2, 2);

    // Build 3D crop plant vertices: stem + 6 phyllotaxis 3D leaves + floating spores
    const leaves = [];
    const leafCount = 6;
    for (let l = 0; l < leafCount; l++) {
      const angle = (l / leafCount) * Math.PI * 2 + 0.35;
      const baseY = 58 - l * 22;
      const length = 72 - Math.abs(l - 2.5) * 8;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const r = t * length;
        const arch = Math.sin(t * Math.PI) * 18 - t * 14;
        const spread = Math.sin(t * Math.PI) * (16 + t * 8);
        // Center vein
        pts.push({
          x: Math.cos(angle) * r,
          y: baseY - arch,
          z: Math.sin(angle) * r,
          t,
          kind: 'vein',
        });
        // Left & right leaf blade margins
        if (s > 0 && s < 10) {
          const px = -Math.sin(angle) * spread;
          const pz = Math.cos(angle) * spread;
          pts.push({
            x: Math.cos(angle) * r + px,
            y: baseY - arch + 4,
            z: Math.sin(angle) * r + pz,
            t,
            kind: 'edgeL',
          });
          pts.push({
            x: Math.cos(angle) * r - px,
            y: baseY - arch + 4,
            z: Math.sin(angle) * r - pz,
            t,
            kind: 'edgeR',
          });
        }
      }
      leaves.push(pts);
    }

    const haloSpores = Array.from({ length: 38 }, (_, i) => ({
      angle: (i / 38) * Math.PI * 2,
      radius: 72 + (i % 5) * 14,
      y: -75 + ((i * 23) % 155),
      speed: 0.4 + (i % 3) * 0.25,
      color: ['#4ade80', '#a3e635', '#facc15', '#2dd4bf', '#34d399'][i % 5],
    }));

    const crownSeeds = Array.from({ length: 12 }, (_, i) => {
      const a = i * 2.39996;
      const r = 3 + (i % 4) * 3;
      return {
        x: Math.cos(a) * r,
        y: -60 - i * 1.8,
        z: Math.sin(a) * r,
        r: 3.4 - i * 0.12,
        c: ['#facc15', '#a3e635', '#4ade80'][i % 3],
      };
    });

    let rot = 0;
    let rafId = 0;
    const cx = size / 2;
    const cy = size / 2 + 12;
    const fov = 320;

    const project = (x, y, z, ry, rx = 0.28) => {
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const scale = fov / (fov + z2 + 110);
      return {
        sx: cx + x1 * scale,
        sy: cy + y2 * scale,
        scale,
        z: z2,
      };
    };

    const render = () => {
      rot += 0.022;
      ctx.clearRect(0, 0, size, size);

      // Base glowing holographic soil disc
      const discGrad = ctx.createRadialGradient(cx, cy + 72, 6, cx, cy + 72, 92);
      discGrad.addColorStop(0, 'rgba(34, 197, 94, 0.38)');
      discGrad.addColorStop(0.6, 'rgba(16, 185, 129, 0.14)');
      discGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 72, 92, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Concentric 3D soil grid rings
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + 72, ring * 28, ring * 8, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(74, 222, 128, ${0.42 - ring * 0.1})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Draw 3D central stem
      const stemBottom = project(0, 72, 0, rot);
      const stemTop = project(0, -68, 0, rot);
      const stemGrad = ctx.createLinearGradient(stemBottom.sx, stemBottom.sy, stemTop.sx, stemTop.sy);
      stemGrad.addColorStop(0, '#15803d');
      stemGrad.addColorStop(0.5, '#22c55e');
      stemGrad.addColorStop(1, '#84cc16');
      ctx.beginPath();
      ctx.moveTo(stemBottom.sx, stemBottom.sy);
      ctx.lineTo(stemTop.sx, stemTop.sy);
      ctx.strokeStyle = stemGrad;
      ctx.lineWidth = 4;
      ctx.stroke();

      // Project & depth-sort leaves
      const projectedLeaves = leaves.map((pts) => {
        const mapped = pts.map((p) => ({ ...p, ...project(p.x, p.y, p.z, rot) }));
        const avgZ = mapped.reduce((a, b) => a + b.z, 0) / mapped.length;
        return { mapped, avgZ };
      });
      projectedLeaves.sort((a, b) => b.avgZ - a.avgZ);

      for (const { mapped } of projectedLeaves) {
        const veins = mapped.filter((p) => p.kind === 'vein');
        const lefts = mapped.filter((p) => p.kind === 'edgeL');
        const rights = mapped.filter((p) => p.kind === 'edgeR');

        // Fill rich multi-colored shaded 3D leaf polygon
        if (lefts.length && rights.length && veins.length > 1) {
          const baseV = veins[0];
          const tipV = veins[veins.length - 1];
          const leafFill = ctx.createLinearGradient(baseV.sx, baseV.sy, tipV.sx, tipV.sy);
          leafFill.addColorStop(0, 'rgba(6, 95, 70, 0.88)');
          leafFill.addColorStop(0.55, 'rgba(34, 197, 94, 0.82)');
          leafFill.addColorStop(1, 'rgba(163, 230, 53, 0.9)');

          ctx.beginPath();
          ctx.moveTo(baseV.sx, baseV.sy);
          for (const lp of lefts) ctx.lineTo(lp.sx, lp.sy);
          ctx.lineTo(tipV.sx, tipV.sy);
          for (let i = rights.length - 1; i >= 0; i--) ctx.lineTo(rights[i].sx, rights[i].sy);
          ctx.closePath();
          ctx.fillStyle = leafFill;
          ctx.fill();
          ctx.strokeStyle = 'rgba(236, 253, 245, 0.52)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Glowing sunlit gold-lime midrib vein
        ctx.beginPath();
        veins.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.sx, v.sy);
          else ctx.lineTo(v.sx, v.sy);
        });
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Cross-mesh ribs + vertex nodes
        for (let i = 0; i < lefts.length; i++) {
          ctx.beginPath();
          ctx.moveTo(lefts[i].sx, lefts[i].sy);
          ctx.lineTo(rights[i].sx, rights[i].sy);
          ctx.strokeStyle = 'rgba(132, 204, 22, 0.28)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // Apical colorful grain/flower crown
      for (const s of crownSeeds) {
        const pt = project(s.x, s.y, s.z, rot);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(1.5, s.r * pt.scale), 0, Math.PI * 2);
        ctx.fillStyle = s.c;
        ctx.fill();
      }

      // Orbiting 3D chlorophyll spores
      for (const sp of haloSpores) {
        const a = sp.angle + rot * sp.speed;
        const x = Math.cos(a) * sp.radius;
        const z = Math.sin(a) * sp.radius;
        const pt = project(x, sp.y + Math.sin(rot * 2 + sp.angle) * 8, z, 0);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(1.2, 2.4 * pt.scale), 0, Math.PI * 2);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0.25, Math.min(0.95, pt.scale));
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Sweeping 3D laser scan plane
      const scanY = cy - 75 + ((Math.sin(rot * 1.6) + 1) * 0.5) * 145;
      ctx.beginPath();
      ctx.ellipse(cx, scanY, 84, 18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'grid',
        placeItems: 'center',
        padding: 20,
        background:
          'radial-gradient(900px 600px at 50% 30%, rgba(16, 185, 129, 0.22), transparent 65%), linear-gradient(180deg, #020b07 0%, #05160e 55%, #020906 100%)',
      }}
    >
      <div
        className="glass-card"
        style={{
          width: 'min(480px, 100%)',
          padding: '28px 26px',
          textAlign: 'center',
          borderColor: 'rgba(74, 222, 128, 0.35)',
          background: 'rgba(4, 20, 13, 0.86)',
        }}
      >
        <div className="holo-pill" style={{ marginBottom: 10 }}>
          <span className="pulse-dot" />
          3D Crop Canopy Engine
        </div>

        {/* 3D Canvas + CSS 3D Orbital Rings */}
        <div
          style={{
            position: 'relative',
            width: 'min(320px, 100%)',
            aspectRatio: '320 / 285',
            margin: '0 auto',
            display: 'grid',
            placeItems: 'center',
            perspective: 1100,
          }}
        >
          <motion.div
            animate={{ rotateZ: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            style={{
              position: 'absolute',
              width: '74%',
              aspectRatio: '1 / 1',
              borderRadius: '50%',
              border: '1.5px dashed rgba(74, 222, 128, 0.35)',
              transform: 'rotateX(68deg)',
              pointerEvents: 'none',
            }}
          />
          <motion.div
            animate={{ rotateZ: -360 }}
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
            style={{
              position: 'absolute',
              width: '86%',
              aspectRatio: '1 / 1',
              borderRadius: '50%',
              border: '1px solid rgba(163, 230, 53, 0.25)',
              transform: 'rotateX(74deg) rotateY(20deg)',
              pointerEvents: 'none',
            }}
          />

          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              aspectRatio: '340 / 320',
              height: 'auto',
              display: 'block',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 }}>
          <Sprout size={18} color="#4ade80" />
          <h2 className="font-display gradient-text" style={{ margin: 0, fontSize: 22 }}>
            AgroVision 3D Spectral AI
          </h2>
        </div>

        <p className="font-mono" style={{ fontSize: 12, color: '#86efac', margin: '8px 0 16px' }}>
          <Sparkles size={12} style={{ verticalAlign: '-2px', marginRight: 6 }} />
          {message || BOOT_STEPS[stepIdx]}
        </p>

        {/* Progress Track */}
        <div
          style={{
            height: 8,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.08)',
            overflow: 'hidden',
            border: '1px solid rgba(74, 222, 128, 0.25)',
          }}
        >
          <motion.div
            animate={{ width: `${progress}%` }}
            transition={{ ease: 'easeOut', duration: 0.15 }}
            style={{
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #16a34a, #4ade80, #a3e635)',
              boxShadow: '0 0 14px rgba(74, 222, 128, 0.8)',
            }}
          />
        </div>

        <div
          className="font-mono"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            color: 'var(--text-muted)',
            marginTop: 8,
          }}
        >
          <span>CANOPY MESH + NDVI</span>
          <span style={{ color: '#4ade80', fontWeight: 700 }}>{progress}%</span>
        </div>
      </div>
    </motion.div>
  );
}
