import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  Sprout,
  Activity,
  Globe,
  Crown,
  User,
  KeyRound,
} from 'lucide-react';
import { api, setToken } from '../services/api';
import OrbitalSatelliteGraphic from './OrbitalSatelliteGraphic';
import Crop3DShowcase from './Crop3DShowcase';

export default function AuthView({ onAuthenticated, backendOnline }) {
  const [mode, setMode] = useState('login');
  const [portal, setPortal] = useState('user'); // 'user' | 'admin'
  const [registerRole, setRegisterRole] = useState('user'); // 'user' | 'admin'
  const [adminKey, setAdminKey] = useState('');
  const [heroView, setHeroView] = useState('3d'); // '3d' | 'orbital'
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
          : await api.register(email, password, {
              full_name: fullName,
              farm_location: farmLocation,
              role: registerRole,
              admin_key: registerRole === 'admin' ? adminKey.trim() : '',
            });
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
          width: 'min(1080px, 100%)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
          gap: 24,
          alignItems: 'center',
        }}
      >
        {/* Left Hero Visual Showcase */}
        <div className="glass-card" style={{ padding: 28, overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            <div className="holo-pill">
              <span className="pulse-dot" />
              AgroVision AI • 3D Bio-Spectral
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { id: '3d', label: '3D Crop' },
                { id: 'orbital', label: 'Satellite' },
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setHeroView(v.id)}
                  className="btn-ghost"
                  style={{
                    padding: '4px 10px',
                    fontSize: 11,
                    borderColor: heroView === v.id ? '#4ade80' : undefined,
                    background: heroView === v.id ? 'rgba(34,197,94,0.18)' : undefined,
                  }}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <h1 className="font-display gradient-text" style={{ fontSize: 'clamp(26px, 3.8vw, 38px)', margin: '0 0 10px', lineHeight: 1.1 }}>
            Precision Crop Pathology & 3D NDVI Studio
          </h1>

          <p style={{ color: 'var(--text-muted)', fontSize: 14.5, lineHeight: 1.6, margin: '0 0 16px' }}>
            Detect leaf diseases, render interactive 3D canopy & NDVI vigor heatmaps, manage role-based Admin reports, and export agronomic PDFs.
          </p>

          {heroView === '3d' ? (
            <Crop3DShowcase
              title="Interactive 3D Crop Specimen"
              subtitle="Hover to tilt • Real-time chlorophyll wireframe"
            />
          ) : (
            <OrbitalSatelliteGraphic compact />
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 14 }}>
            {[
              { icon: Sprout, label: '6 Pathologies', sub: 'Spectral Model' },
              { icon: Activity, label: '3D + NDVI', sub: 'Heatmap Lens' },
              { icon: ShieldCheck, label: 'Role Access', sub: 'Admin & User' },
            ].map(({ icon: Icon, label, sub }) => (
              <div
                key={label}
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'rgba(34,197,94,0.06)',
                  border: '1px solid rgba(74,222,128,0.18)',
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
        <div className="glass-card" style={{ padding: 30 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div>
              <h2 className="font-display" style={{ margin: 0, fontSize: 24 }}>
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                {mode === 'login'
                  ? 'Access your role-based green workspace'
                  : 'Register as Standard User or Admin with private key'}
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
                background: backendOnline ? 'rgba(34,197,94,0.16)' : 'rgba(163,230,53,0.12)',
                color: backendOnline ? '#4ade80' : '#bef264',
                border: '1px solid rgba(74,222,128,0.35)',
              }}
            >
              <Globe size={12} />
              {backendOnline ? 'API Online' : 'Connecting…'}
            </div>
          </div>

          {/* Mode Toggle */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              padding: 5,
              borderRadius: 14,
              background: 'rgba(3, 12, 8, 0.85)',
              border: '1px solid var(--border)',
              marginBottom: 16,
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
                      ? 'linear-gradient(135deg, #22c55e, #a3e635)'
                      : 'transparent',
                  transition: 'all 0.2s ease',
                }}
              >
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {/* Portal Selector on Login / Role Selector on Register */}
          {mode === 'login' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
              {[
                { id: 'user', label: 'User Dashboard', icon: User, color: '#4ade80' },
                { id: 'admin', label: 'Admin Dashboard', icon: Crown, color: '#a3e635' },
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
                      background: active ? 'rgba(34,197,94,0.18)' : undefined,
                      color: active ? '#ecfdf5' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={14} color={active ? color : '#86efacaa'} />
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
              {[
                { id: 'user', label: 'Standard User', icon: User },
                { id: 'admin', label: 'Admin (Private Key)', icon: Crown },
              ].map(({ id, label, icon: Icon }) => {
                const active = registerRole === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setRegisterRole(id);
                      setError('');
                    }}
                    className="btn-ghost"
                    style={{
                      padding: '9px 10px',
                      fontSize: 12,
                      borderColor: active ? '#4ade80' : undefined,
                      background: active ? 'rgba(34,197,94,0.18)' : undefined,
                      color: active ? '#ecfdf5' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={14} color={active ? '#a3e635' : '#86efacaa'} />
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {mode === 'register' && registerRole === 'admin' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'rgba(34, 197, 94, 0.1)',
                  border: '1px solid rgba(163, 230, 53, 0.4)',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#bef264', fontWeight: 600, marginBottom: 6 }}>
                  <KeyRound size={13} />
                  Private Admin Secret Key
                </label>
                <input
                  className="input-field"
                  type="password"
                  required
                  placeholder="Enter private admin key"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                />
              </motion.div>
            )}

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

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 4 }}>
              {loading
                ? 'Authenticating…'
                : mode === 'login'
                ? portal === 'admin'
                  ? 'Enter Admin Green Console'
                  : 'Enter Diagnostic Studio'
                : registerRole === 'admin'
                ? 'Register Admin & Launch'
                : 'Create Account & Launch'}
              <ArrowRight size={17} />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
