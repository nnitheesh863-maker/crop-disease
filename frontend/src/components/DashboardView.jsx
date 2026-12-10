import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Download,
  FlaskConical,
  History,
  Leaf,
  LogOut,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Sprout,
  Trash2,
  Eye,
  Satellite,
  User,
} from 'lucide-react';
import { api, resolveAssetUrl } from '../services/api';
import ScannerDropzone from './ScannerDropzone';
import ConfidenceGauge from './ConfidenceGauge';
import { NdviHistogram, NdviScaleMeter, ProbabilityBars } from './NdviCharts';
import SpectralCompareSlider from './SpectralCompareSlider';
import Crop3DShowcase from './Crop3DShowcase';
import ProfileView from './ProfileView';

function AnimatedCounter({ value, decimals = 0, suffix = '' }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const target = Number(value) || 0;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 600);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span>
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export default function DashboardView({ user, onUserUpdated, onLogout }) {
  const [tab, setTab] = useState('scanner');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [activeResult, setActiveResult] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(null);
  const [diseases, setDiseases] = useState({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  const refreshData = async () => {
    try {
      const [h, s] = await Promise.all([api.history(), api.stats()]);
      setHistory(Array.isArray(h) ? h : []);
      setStats(s);
    } catch (err) {
      if (err.status === 401) onLogout();
    }
  };

  useEffect(() => {
    refreshData();
    api.diseases().then((d) => setDiseases(d.diseases || {})).catch(() => {});
  }, []);

  const handleSelectFile = (f) => {
    setFile(f);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    try {
      const res = await api.predict(file);
      setActiveResult({
        ...res,
        previewLocalUrl: previewUrl,
      });
      setNoteDraft(res.notes || '');
      showToast(`Analysis saved to cloud: ${res.disease} (${res.confidence.toFixed(1)}%)`);
      refreshData();
    } catch (err) {
      showToast(err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleInspectHistory = (item) => {
    setActiveResult({
      id: item.id,
      user_email: item.user_email,
      disease: item.disease,
      confidence: item.confidence,
      probabilities: item.probabilities || {},
      model_mode: item.model_mode,
      status: item.status,
      ndvi: {
        mean: item.ndvi_mean ?? 0,
        histogram: [],
        zones: item.zones || {},
        heatmap_data_url: item.heatmap_data_url,
        lesion_overlay_data_url: item.lesion_overlay_data_url,
      },
      treatment: item.treatment,
      fertilizer: item.fertilizer,
      prevention: item.prevention,
      symptoms: item.symptoms,
      severity: item.severity,
      pathogen_type: item.pathogen_type,
      color: item.color,
      notes: item.notes || '',
      verified_by: item.verified_by || '',
      image_url: item.image_url,
      previewLocalUrl: resolveAssetUrl(item.image_url),
    });
    setNoteDraft(item.notes || '');
    setTab('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveNote = async () => {
    if (!activeResult?.id) return;
    setSavingNote(true);
    try {
      const updated = await api.updateHistoryNotes(activeResult.id, noteDraft);
      setActiveResult((prev) => (prev ? { ...prev, notes: updated.notes } : prev));
      showToast('Scan notes saved to database.');
      refreshData();
    } catch (err) {
      showToast(err.message || 'Could not save notes');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteHistory(id);
      if (activeResult?.id === id) setActiveResult(null);
      showToast(`Removed scan #${id}`);
      refreshData();
    } catch (err) {
      showToast(err.message || 'Delete failed');
    }
  };

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesQuery =
        !search.trim() ||
        item.disease.toLowerCase().includes(search.toLowerCase()) ||
        String(item.id).includes(search.trim());
      return matchesStatus && matchesQuery;
    });
  }, [history, search, statusFilter]);

  const navItems = [
    { id: 'scanner', label: 'Diagnostic Lab', icon: FlaskConical },
    { id: 'history', label: 'Scan History', icon: History, badge: history.length },
    { id: 'atlas', label: 'Pathology Atlas', icon: BookOpen },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside
        style={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          padding: 20,
          borderRight: '1px solid rgba(74, 222, 128, 0.22)',
          background: 'linear-gradient(180deg, rgba(4, 22, 14, 0.9), rgba(3, 12, 8, 0.88))',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          zIndex: 10,
        }}
        className="sidebar-panel"
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #22c55e, #a3e635)',
              display: 'grid',
              placeItems: 'center',
              color: '#03130b',
              boxShadow: '0 0 24px rgba(34,197,94,0.35)',
            }}
          >
            <Sprout size={22} />
          </div>
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.01em' }}>
              AgroVision AI
            </div>
            <div className="font-mono" style={{ fontSize: 11, color: '#4ade80' }}>
              SPECTRAL v2.0
            </div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: active ? '1px solid rgba(74,222,128,0.42)' : '1px solid transparent',
                  background: active
                    ? 'linear-gradient(135deg, rgba(34,197,94,0.22), rgba(163,230,53,0.12))'
                    : 'transparent',
                  color: active ? '#f8fafc' : 'var(--text-muted)',
                  fontWeight: active ? 600 : 500,
                  fontSize: 14,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Icon size={17} color={active ? '#4ade80' : '#94a3b8'} />
                  {label}
                </span>
                {badge > 0 && (
                  <span
                    className="font-mono"
                    style={{
                      fontSize: 11,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: 'rgba(56,189,248,0.18)',
                      color: '#7dd3fc',
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div
          style={{
            padding: 14,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Signed In
            </span>
            <span
              className="font-mono"
              style={{
                fontSize: 10,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'rgba(56,189,248,0.16)',
                color: '#7dd3fc',
              }}
            >
              USER
            </span>
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4, wordBreak: 'break-all' }}>
            {user?.full_name || user?.email}
          </div>
          {user?.full_name && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all', marginTop: 2 }}>
              {user.email}
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="btn-ghost"
            style={{ width: '100%', marginTop: 12, padding: '9px 12px', fontSize: 13 }}
          >
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content" style={{ padding: '20px clamp(12px, 3vw, 34px)', maxWidth: 1240, width: '100%', margin: '0 auto' }}>
        {/* Mobile Quick Nav */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div>
            <h1 className="font-display gradient-text" style={{ margin: 0, fontSize: 'clamp(22px, 3vw, 30px)' }}>
              {tab === 'scanner' && 'Crop Pathology & Spectral Studio'}
              {tab === 'history' && 'Diagnostic Archive'}
              {tab === 'atlas' && 'Agronomic Pathology Atlas'}
              {tab === 'profile' && 'Profile & Cloud Account'}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
              Real-time leaf classification, false-color NDVI mapping & actionable treatment protocols
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="top-nav-pills" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {navItems.map(({ id, label }) => (
                <button
                  key={`top-${id}`}
                  type="button"
                  onClick={() => setTab(id)}
                  className="btn-ghost"
                  style={{
                    padding: '8px 12px',
                    fontSize: 12,
                    borderColor: tab === id ? '#22c55e' : undefined,
                    background: tab === id ? 'rgba(34,197,94,0.14)' : undefined,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="btn-ghost mobile-logout-btn"
              style={{ padding: '8px 12px', fontSize: 12 }}
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="kpi-grid" style={{ marginBottom: 22 }}>
          {[
            {
              label: 'Total Scans',
              val: stats?.total_scans ?? history.length,
              decimals: 0,
              suffix: '',
              icon: Activity,
              color: '#4ade80',
            },
            {
              label: 'Healthy Canopy Rate',
              val: stats?.healthy_rate ?? 0,
              decimals: 1,
              suffix: '%',
              icon: CheckCircle2,
              color: '#22c55e',
            },
            {
              label: 'Mean Confidence',
              val: stats?.avg_confidence ?? 0,
              decimals: 1,
              suffix: '%',
              icon: Sparkles,
              color: '#a3e635',
            },
            {
              label: 'Mean NDVI Proxy',
              val: stats?.avg_ndvi ?? 0,
              decimals: 3,
              suffix: '',
              icon: Satellite,
              color: '#2dd4bf',
            },
          ].map(({ label, val, decimals, suffix, icon: Icon, color }, idx) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className="glass-card glass-card-interactive"
              style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
                <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 4, color }}>
                  <AnimatedCounter value={val} decimals={decimals} suffix={suffix} />
                </div>
              </div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  background: `${color}1f`,
                  border: `1px solid ${color}44`,
                  display: 'grid',
                  placeItems: 'center',
                  color,
                }}
              >
                <Icon size={20} />
              </div>
            </motion.div>
          ))}
        </div>

        {/* TAB 1: SCANNER & DIAGNOSTIC RESULT */}
        {tab === 'scanner' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'stretch' }}>
              <div style={{ flex: '2 1 320px', minWidth: 0 }}>
                <ScannerDropzone
                  file={file}
                  previewUrl={previewUrl}
                  analyzing={analyzing}
                  onSelectFile={handleSelectFile}
                  onAnalyze={handleAnalyze}
                />
              </div>
              {!activeResult && (
                <div style={{ flex: '1 1 290px', minWidth: 0 }}>
                  <Crop3DShowcase
                    title="3D Crop Bio-Twin"
                    subtitle="Interactive chlorophyll & spectral mesh"
                  />
                </div>
              )}
            </div>

            <AnimatePresence>
              {activeResult && (
                <motion.section
                  key={activeResult.id}
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-card"
                  style={{ padding: 26 }}
                >
                  {/* Result Header */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 14,
                      paddingBottom: 18,
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span
                          className="holo-pill"
                          style={{
                            borderColor:
                              activeResult.status === 'healthy'
                                ? 'rgba(34,197,94,0.45)'
                                : 'rgba(249,115,22,0.45)',
                            color: activeResult.status === 'healthy' ? '#86efac' : '#fdba74',
                          }}
                        >
                          {activeResult.status === 'healthy' ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <ShieldAlert size={14} />
                          )}
                          {activeResult.status === 'healthy' ? 'Healthy Canopy' : `Alert • ${activeResult.severity || 'Unhealthy'}`}
                        </span>
                        <span className="font-mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Scan #{activeResult.id} • {activeResult.model_mode}
                        </span>
                      </div>
                      <h2 className="font-display" style={{ fontSize: 28, margin: '10px 0 4px' }}>
                        {activeResult.disease}
                      </h2>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {activeResult.pathogen_type}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => api.downloadReport(activeResult.id)}
                    >
                      <Download size={17} />
                      Download PDF Report
                    </button>
                  </div>

                  {/* Gauge + Spectral Compare Slider + Probabilities */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                      gap: 16,
                      marginTop: 22,
                      alignItems: 'center',
                    }}
                  >
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 18,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 18,
                      }}
                    >
                      <ConfidenceGauge
                        value={activeResult.confidence}
                        status={activeResult.status}
                      />
                      <ProbabilityBars
                        probabilities={activeResult.probabilities}
                        activeDisease={activeResult.disease}
                      />
                    </div>

                    <div
                      style={{
                        padding: 18,
                        borderRadius: 18,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <SpectralCompareSlider
                        originalSrc={
                          activeResult.previewLocalUrl ||
                          resolveAssetUrl(activeResult.image_url)
                        }
                        heatmapSrc={activeResult.ndvi?.heatmap_data_url}
                        lesionSrc={activeResult.ndvi?.lesion_overlay_data_url}
                      />
                    </div>
                  </div>

                  {/* NDVI Histogram & Vigor Zones */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
                      gap: 16,
                      marginTop: 20,
                    }}
                  >
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 18,
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <NdviScaleMeter
                        mean={activeResult.ndvi?.mean ?? 0}
                        zones={activeResult.ndvi?.zones ?? {}}
                      />
                    </div>

                    {activeResult.ndvi?.histogram?.length > 0 && (
                      <div
                        style={{
                          padding: 18,
                          borderRadius: 18,
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <NdviHistogram
                          histogram={activeResult.ndvi.histogram}
                          mean={activeResult.ndvi.mean}
                        />
                      </div>
                    )}
                  </div>

                  {/* Agronomic Action Cards */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                      gap: 14,
                      marginTop: 20,
                    }}
                  >
                    {[
                      {
                        title: 'Observed Symptoms',
                        text: activeResult.symptoms || 'Spectral variance analyzed across RGB/NIR proxy channels.',
                        accent: '#38bdf8',
                      },
                      {
                        title: 'Recommended Treatment',
                        text: activeResult.treatment || '—',
                        accent: '#22c55e',
                      },
                      {
                        title: 'Fertilizer & Soil Boost',
                        text: activeResult.fertilizer || '—',
                        accent: '#f59e0b',
                      },
                      {
                        title: 'Preventive Protocol',
                        text: activeResult.prevention || 'Maintain weekly scouting & canopy airflow.',
                        accent: '#a855f7',
                      },
                    ].map((card) => (
                      <div
                        key={card.title}
                        style={{
                          padding: 16,
                          borderRadius: 16,
                          background: 'rgba(6, 12, 28, 0.72)',
                          border: `1px solid ${card.accent}33`,
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 700, color: card.accent, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                          {card.title}
                        </div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.55, color: '#e2e8f0' }}>
                          {card.text}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Field Notes & MongoDB Update */}
                  <div
                    style={{
                      marginTop: 18,
                      padding: 16,
                      borderRadius: 16,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>
                        Field Observation Notes
                      </span>
                      {activeResult.verified_by && (
                        <span className="font-mono" style={{ fontSize: 11, color: '#4ade80' }}>
                          ✓ Verified by {activeResult.verified_by}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <input
                        className="input-field"
                        style={{ flex: '1 1 260px' }}
                        placeholder="Add plot ID, weather context, or treatment follow-up notes…"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={savingNote}
                        onClick={handleSaveNote}
                      >
                        <Save size={15} />
                        {savingNote ? 'Saving…' : 'Save Notes'}
                      </button>
                    </div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* TAB 2: HISTORY */}
        {tab === 'history' && (
          <section className="glass-card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
                <Search
                  size={16}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  className="input-field"
                  style={{ paddingLeft: 40 }}
                  placeholder="Search by disease or scan ID…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                {['all', 'healthy', 'unhealthy'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className="btn-ghost"
                    style={{
                      textTransform: 'capitalize',
                      borderColor: statusFilter === st ? '#38bdf8' : undefined,
                      background: statusFilter === st ? 'rgba(56,189,248,0.16)' : undefined,
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-muted)' }}>
                <Leaf size={34} style={{ opacity: 0.5, marginBottom: 10 }} />
                <div>No diagnostic records match your filter.</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: 14 }}>
                {filteredHistory.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.04, 0.3) }}
                    className="glass-card glass-card-interactive"
                    style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
                  >
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <img
                        src={item.heatmap_data_url || resolveAssetUrl(item.image_url)}
                        alt={item.disease}
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 12,
                          objectFit: 'cover',
                          background: '#050914',
                          border: '1px solid var(--border)',
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            #{item.id}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: 999,
                              background:
                                item.status === 'healthy'
                                  ? 'rgba(34,197,94,0.16)'
                                  : 'rgba(249,115,22,0.16)',
                              color: item.status === 'healthy' ? '#4ade80' : '#fb923c',
                            }}
                          >
                            {item.confidence.toFixed(1)}%
                          </span>
                        </div>
                        <div className="font-display" style={{ fontSize: 16, fontWeight: 700, marginTop: 3 }}>
                          {item.disease}
                        </div>
                        <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          NDVI {item.ndvi_mean !== null ? item.ndvi_mean.toFixed(3) : 'n/a'} • {item.created_at}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
                        onClick={() => handleInspectHistory(item)}
                      >
                        <Eye size={14} />
                        Inspect
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '8px 10px', fontSize: 12 }}
                        onClick={() => api.downloadReport(item.id)}
                        title="Download PDF"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '8px 10px', fontSize: 12, color: '#fca5a5' }}
                        onClick={() => handleDelete(item.id)}
                        title="Delete record"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: PATHOLOGY ATLAS */}
        {tab === 'atlas' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="glass-card" style={{ padding: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 20, alignItems: 'center' }}>
              <div>
                <div className="holo-pill" style={{ marginBottom: 10 }}>
                  <Satellite size={13} />
                  Spectral Sensing Pipeline
                </div>
                <h2 className="font-display" style={{ margin: '0 0 10px', fontSize: 22 }}>
                  How AgroVision Measures Canopy Health
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.65 }}>
                  Healthy chlorophyll absorbs visible red light and strongly reflects near-infrared (NIR) wavelengths. Our pipeline fuses a MobileNetV2-ready classifier with an RGB-to-NIR spectral proxy to compute per-pixel NDVI maps, cloud brightness masks, and necrotic lesion contours.
                </p>
              </div>
              <Crop3DShowcase
                title="3D Canopy Spectral Model"
                subtitle="Lush Bio-3D & NDVI Thermal visualization"
                height={230}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>
              {Object.entries(diseases).map(([name, info], idx) => (
                <motion.div
                  key={name}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="glass-card glass-card-interactive"
                  style={{ padding: 20 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <h3 className="font-display" style={{ margin: 0, fontSize: 19, color: info.color || '#4ade80' }}>
                      {name}
                    </h3>
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 11,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: `${info.color || '#22c55e'}22`,
                        color: info.color || '#4ade80',
                        border: `1px solid ${info.color || '#22c55e'}44`,
                      }}
                    >
                      Severity: {info.severity}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#7dd3fc', marginBottom: 10 }}>{info.pathogen_type}</div>
                  <p style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.55, margin: '0 0 10px' }}>
                    <strong>Symptoms:</strong> {info.symptoms}
                  </p>
                  <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.55, margin: '0 0 8px' }}>
                    <strong>Treatment:</strong> {info.treatment}
                  </p>
                  <p style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.55, margin: 0 }}>
                    <strong>Nutrition:</strong> {info.fertilizer}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: USER PROFILE */}
        {tab === 'profile' && (
          <ProfileView
            user={user}
            onUserUpdated={onUserUpdated}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={`mob-${id}`}
            type="button"
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
          >
            <Icon size={18} color={tab === id ? '#4ade80' : '#86efacaa'} />
            <span>{label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="floating-toast"
            style={{
              padding: '12px 18px',
              borderRadius: 14,
              background: 'rgba(10, 18, 38, 0.94)',
              border: '1px solid rgba(56, 189, 248, 0.45)',
              color: '#f8fafc',
              fontSize: 13,
              fontWeight: 500,
              boxShadow: '0 14px 40px rgba(0,0,0,0.55)',
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
