import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Sprout, Activity, Globe, Crown, User } from 'lucide-react';
import { api, setToken } from '../services/api';
import OrbitalSatelliteGraphic from './OrbitalSatelliteGraphic';

export default function AuthView({ onAuthenticated, backendOnline }) {
  const [mode, setMode] = useState('login');
  const [portal, setPortal] = useState('user'); // 'user' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(email, password, { full_name: fullName, farm_location: farmLocation });
      const userObj = res.user || { email, role: 'user' };
      if (mode === 'login' && portal === 'admin' && userObj.role !== 'admin') {
        setToken('');
        setError('Access denied: this account has standard User role, not Admin.');
        return;
      }
      if (res.token) setToken(res.token);
      onAuthenticated(userObj);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        zIndex: 2,
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px 18px',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{
          width: 'min(1060px, 100%)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'center',
        }}
      >
        {/* Left Hero Visual Showcase */}
        <div className="glass-card" style={{ padding: 30, overflow: 'hidden' }}>
          <div className="holo-pill" style={{ marginBottom: 14 }}>
            <span className="pulse-dot" />
            AgroVision AI • Orbital & Leaf Diagnostics
          </div>

          <h1 className="font-display gradient-text" style={{ fontSize: 'clamp(28px, 4vw, 40px)', margin: '0 0 12px', lineHeight: 1.1 }}>
            Precision Crop Pathology & Spectral NDVI
          </h1>

          <p style={{ color: 'var(--text-muted)', fontSize: 15, lineHeight: 1.6, margin: '0 0 18px' }}>
            Detect leaf diseases, compute real-time NDVI vegetation vigor heatmaps, segment necrotic lesions, and export agronomic PDF diagnostics.
          </p>

          <OrbitalSatelliteGraphic compact />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 14 }}>
            {[
              { icon: Sprout, label: '6 Pathologies', sub: 'CNN + Spectral CV' },
              { icon: Activity, label: 'NDVI Matrix', sub: 'False-Color Map' },
              { icon: ShieldCheck, label: 'PDF Reports', sub: 'Instant Export' },
            ].map(({ icon: Icon, label, sub }) => (
              <div
                key={label}
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(148,163,184,0.12)',
                }}
              >
                <Icon size={16} color="#4ade80" />
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>{label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="glass-card" style={{ padding: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <h2 className="font-display" style={{ margin: 0, fontSize: 24 }}>
                {mode === 'login' ? 'Welcome back' : 'Create workspace'}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                {mode === 'login'
                  ? 'Sign in to access your diagnostic console'
                  : 'Register an agronomist account in seconds'}
              </p>
            </div>
            <div
              className="font-mono"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                padding: '5px 10px',
                borderRadius: 999,
                background: backendOnline ? 'rgba(34,197,94,0.14)' : 'rgba(245,158,11,0.14)',
                color: backendOnline ? '#4ade80' : '#fbbf24',
                border: `1px solid ${backendOnline ? 'rgba(34,197,94,0.35)' : 'rgba(245,158,11,0.35)'}`,
              }}
            >
              <Globe size={12} />
              {backendOnline ? 'API Online' : 'Connecting…'}
            </div>
          </div>

          {/* Segmented Mode Switch */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              padding: 5,
              borderRadius: 14,
              background: 'rgba(5, 9, 20, 0.7)',
              border: '1px solid var(--border)',
              marginBottom: 20,
            }}
          >
            {['login', 'register'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: 0,
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                  color: mode === m ? '#03130b' : 'var(--text-muted)',
                  background:
                    mode === m
                      ? 'linear-gradient(135deg, #22c55e, #38bdf8)'
                      : 'transparent',
                  transition: 'all 0.2s ease',
                }}
              >
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {mode === 'login' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
              {[
                { id: 'user', label: 'User Dashboard', icon: User, color: '#22c55e' },
                { id: 'admin', label: 'Admin Dashboard', icon: Crown, color: '#f59e0b' },
              ].map(({ id, label, icon: Icon, color }) => {
                const active = portal === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPortal(id);
                      setError('');
                    }}
                    className="btn-ghost"
                    style={{
                      padding: '9px 10px',
                      fontSize: 12,
                      borderColor: active ? color : undefined,
                      background: active ? `${color}22` : undefined,
                      color: active ? '#f8fafc' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={14} color={active ? color : '#94a3b8'} />
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Full Name
                  </label>
                  <input
                    className="input-field"
                    type="text"
                    placeholder="Nitheesh Kumar"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                    Farm / Plot
                  </label>
                  <input
                    className="input-field"
                    type="text"
                    placeholder="Sector B-12"
                    value={farmLocation}
                    onChange={(e) => setFarmLocation(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                Email Address
              </label>
              <input
                className="input-field"
                type="email"
                required
                placeholder="agronomist@farm.io"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                Password (min 6 characters)
              </label>
              <input
                className="input-field"
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#fca5a5',
                  fontSize: 13,
                }}
              >
                {error}
              </motion.div>
            )}

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              {loading
                ? 'Authenticating…'
                : mode === 'login'
                ? 'Enter Diagnostic Studio'
                : 'Create Account & Launch'}
              <ArrowRight size={17} />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
