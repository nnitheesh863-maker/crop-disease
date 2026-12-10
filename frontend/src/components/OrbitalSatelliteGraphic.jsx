import { motion } from 'framer-motion';

/**
 * Animated SVG Satellite & Multispectral Canopy Telemetry Illustration.
 */
export default function OrbitalSatelliteGraphic({ compact = false }) {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: compact ? 360 : 520,
        margin: '0 auto',
      }}
    >
      <svg
        viewBox="0 0 480 340"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <defs>
          <linearGradient id="beamGrad" x1="240" y1="78" x2="240" y2="275" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#22c55e" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="fieldGrad" x1="60" y1="220" x2="420" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f2922" />
            <stop offset="50%" stopColor="#143d2c" />
            <stop offset="100%" stopColor="#0b2239" />
          </linearGradient>
          <linearGradient id="satMetal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Orbital Rings */}
        <motion.ellipse
          cx="240"
          cy="115"
          rx="195"
          ry="48"
          stroke="rgba(56, 189, 248, 0.22)"
          strokeWidth="1.2"
          strokeDasharray="6 6"
          animate={{ rotate: [0, 3, 0, -3, 0] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '240px 115px' }}
        />
        <ellipse
          cx="240"
          cy="115"
          rx="145"
          ry="34"
          stroke="rgba(34, 197, 94, 0.2)"
          strokeWidth="1"
        />

        {/* Tilted Multispectral Terrain Grid */}
        <g>
          <polygon
            points="100,220 380,220 445,308 35,308"
            fill="url(#fieldGrad)"
            stroke="rgba(74, 222, 128, 0.35)"
            strokeWidth="1.5"
          />
          {/* Perspective grid lines */}
          {[0.2, 0.4, 0.6, 0.8].map((t, idx) => {
            const topX = 100 + (380 - 100) * t;
            const botX = 35 + (445 - 35) * t;
            return (
              <line
                key={`v-${idx}`}
                x1={topX}
                y1="220"
                x2={botX}
                y2="308"
                stroke="rgba(56, 189, 248, 0.18)"
                strokeWidth="1"
              />
            );
          })}
          {[242, 264, 286].map((y, idx) => {
            const ratio = (y - 220) / 88;
            const lx = 100 - 65 * ratio;
            const rx = 380 + 65 * ratio;
            return (
              <line
                key={`h-${idx}`}
                x1={lx}
                y1={y}
                x2={rx}
                y2={y}
                stroke="rgba(34, 197, 94, 0.22)"
                strokeWidth="1"
              />
            );
          })}

          {/* Highlighted NDVI plot sectors */}
          <motion.polygon
            points="170,242 232,242 236,264 162,264"
            fill="rgba(34, 197, 94, 0.35)"
            stroke="#4ade80"
            strokeWidth="1.2"
            animate={{ opacity: [0.45, 0.95, 0.45] }}
            transition={{ duration: 2.6, repeat: Infinity }}
          />
          <motion.polygon
            points="250,264 316,264 328,286 254,286"
            fill="rgba(249, 115, 22, 0.35)"
            stroke="#fb923c"
            strokeWidth="1.2"
            animate={{ opacity: [0.35, 0.9, 0.35] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: 0.7 }}
          />
          <motion.polygon
            points="105,264 162,264 152,286 88,286"
            fill="rgba(56, 189, 248, 0.25)"
            stroke="#38bdf8"
            strokeWidth="1"
            animate={{ opacity: [0.3, 0.75, 0.3] }}
            transition={{ duration: 3, repeat: Infinity, delay: 1.2 }}
          />
        </g>

        {/* Sweeping Multispectral Scan Cone */}
        <motion.polygon
          points="240,78 135,286 345,286"
          fill="url(#beamGrad)"
          animate={{ opacity: [0.55, 0.9, 0.55] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Animated Scan Line across Field */}
        <motion.line
          x1="120"
          y1="226"
          x2="360"
          y2="226"
          stroke="#4ade80"
          strokeWidth="2.5"
          filter="url(#softGlow)"
          initial={{ y: 0 }}
          animate={{ y: [0, 74, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Orbiting Satellite */}
        <motion.g
          animate={{ y: [-5, 5, -5], x: [-8, 8, -8] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Left solar wing */}
          <rect x="158" y="48" width="52" height="22" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="175" y1="48" x2="175" y2="70" stroke="rgba(56,189,248,0.45)" />
          <line x1="192" y1="48" x2="192" y2="70" stroke="rgba(56,189,248,0.45)" />
          <line x1="158" y1="59" x2="210" y2="59" stroke="rgba(56,189,248,0.45)" />

          {/* Right solar wing */}
          <rect x="270" y="48" width="52" height="22" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="287" y1="48" x2="287" y2="70" stroke="rgba(56,189,248,0.45)" />
          <line x1="304" y1="48" x2="304" y2="70" stroke="rgba(56,189,248,0.45)" />
          <line x1="270" y1="59" x2="322" y2="59" stroke="rgba(56,189,248,0.45)" />

          {/* Connector struts */}
          <line x1="210" y1="59" x2="224" y2="59" stroke="#94a3b8" strokeWidth="3" />
          <line x1="256" y1="59" x2="270" y2="59" stroke="#94a3b8" strokeWidth="3" />

          {/* Satellite core */}
          <rect x="224" y="43" width="32" height="32" rx="7" fill="url(#satMetal)" stroke="#e2e8f0" strokeWidth="1.2" />
          <circle cx="240" cy="76" r="5" fill="#38bdf8" filter="url(#softGlow)" />
          <motion.circle
            cx="240"
            cy="76"
            r="9"
            stroke="#22c55e"
            strokeWidth="1.5"
            animate={{ scale: [0.8, 1.9], opacity: [0.9, 0] }}
            transition={{ duration: 1.6, repeat: Infinity }}
            style={{ transformOrigin: '240px 76px' }}
          />
        </motion.g>

        {/* Floating Telemetry Chips */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="10" fill="#cbd5e1">
          <motion.g animate={{ y: [-3, 3, -3] }} transition={{ duration: 4, repeat: Infinity }}>
            <rect x="26" y="130" width="108" height="28" rx="8" fill="rgba(10,18,38,0.85)" stroke="rgba(34,197,94,0.45)" />
            <circle cx="39" cy="144" r="3.5" fill="#4ade80" />
            <text x="49" y="148">NDVI +0.74</text>
          </motion.g>
          <motion.g animate={{ y: [3, -3, 3] }} transition={{ duration: 4.5, repeat: Infinity }}>
            <rect x="346" y="138" width="114" height="28" rx="8" fill="rgba(10,18,38,0.85)" stroke="rgba(56,189,248,0.45)" />
            <circle cx="359" cy="152" r="3.5" fill="#38bdf8" />
            <text x="369" y="156">NIR 840nm</text>
          </motion.g>
        </g>
      </svg>
    </div>
  );
}
