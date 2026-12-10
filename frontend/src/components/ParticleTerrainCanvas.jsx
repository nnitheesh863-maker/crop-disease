import { useEffect, useRef } from 'react';

/**
 * Full-bleed 60fps interactive HTML5 Canvas featuring:
 * 1) Flowing agricultural topographic contour lines
 * 2) Drifting bioluminescent chlorophyll & spectral telemetry particles
 * 3) Mouse-reactive parallax & proximity filaments
 */
export default function ParticleTerrainCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width * 0.5, y: height * 0.4, active: false };
    const particleCount = Math.min(72, Math.max(32, Math.floor(width / 22)));
    const palette = ['#22c55e', '#4ade80', '#a3e635', '#10b981', '#2dd4bf'];

    const particles = Array.from({ length: particleCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.15 - Math.random() * 0.35,
      r: 1.4 + Math.random() * 2.2,
      color: palette[i % palette.length],
      alpha: 0.3 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const onMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseleave', onLeave);

    let tick = 0;
    const draw = () => {
      tick += 0.012;
      ctx.clearRect(0, 0, width, height);

      // Subtle animated topographic contour waves near bottom
      const waveCount = 6;
      for (let w = 0; w < waveCount; w++) {
        ctx.beginPath();
        const baseY = height * (0.58 + w * 0.075);
        for (let x = 0; x <= width; x += 28) {
          const mx = mouse.active ? ((mouse.x - width / 2) / width) * 18 : 0;
          const y =
            baseY +
            Math.sin(x * 0.0045 + tick + w * 0.7) * 20 +
            Math.cos(x * 0.009 - tick * 0.8 + w) * 10 +
            mx * 0.2;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          w % 2 === 0
            ? `rgba(34, 197, 94, ${0.09 + w * 0.015})`
            : `rgba(163, 230, 53, ${0.06 + w * 0.01})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Particles & proximity filaments
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + Math.sin(tick * 1.4 + p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        // Draw glow particle
        const pulse = 0.75 + Math.sin(tick * 2.5 + p.phase) * 0.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * pulse;
        ctx.fill();

        // Connect nearby particles
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 115) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = '#38bdf8';
            ctx.globalAlpha = (1 - dist / 115) * 0.14;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        // Mouse attraction filament
        if (mouse.active) {
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const mdist = Math.hypot(mdx, mdy);
          if (mdist < 150) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = '#4ade80';
            ctx.globalAlpha = (1 - mdist / 150) * 0.24;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1,
        pointerEvents: 'none',
      }}
    />
  );
}
