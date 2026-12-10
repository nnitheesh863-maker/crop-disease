import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Crown,
  FlaskConical,
  LogOut,
  ShieldCheck,
  Users,
  User,
  Database,
} from 'lucide-react';
import { api, resolveAssetUrl } from '../services/api';
import AdminConsole from './AdminConsole';
import ProfileView from './ProfileView';
import ScannerDropzone from './ScannerDropzone';
import ConfidenceGauge from './ConfidenceGauge';
import { NdviHistogram, NdviScaleMeter, ProbabilityBars } from './NdviCharts';
import SpectralCompareSlider from './SpectralCompareSlider';

/**
 * Dedicated Administrator Dashboard (Role-Based Access: role === 'admin').
 * Distinct amber/gold command center layout landing directly on 20x Platform
 * Reports, User CRUD Management, Global Scan Audit, and Admin Profile.
 */
export default function AdminDashboardView({ user, onUserUpdated, onLogout }) {
  const [section, setSection] = useState('reports'); // 'reports' | 'users' | 'scans' | 'scanner' | 'profile'
  const [diseases, setDiseases] = useState({});
  const [inspectedScan, setInspectedScan] = useState(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    api.diseases().then((d) => setDiseases(d.diseases || {})).catch(() => {});
  }, []);

  const handleInspectScan = (item) => {
    setInspectedScan({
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
      notes: item.notes || '',
      verified_by: item.verified_by || '',
      image_url: item.image_url,
      previewLocalUrl: resolveAssetUrl(item.image_url),
    });
    setSection('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      setInspectedScan({ ...res, previewLocalUrl: previewUrl });
      showToast(`Admin scan stored in MongoDB: ${res.disease} (${res.confidence.toFixed(1)}%)`);
    } catch (err) {
      showToast(err.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const navItems = [
    { id: 'reports', label: '20x Reports & KPIs', icon: BarChart3 },
    { id: 'users', label: 'User Management (CRUD)', icon: Users },
    { id: 'scans', label: 'All User Scans', icon: Activity },
    { id: 'scanner', label: 'Spectral Lab & Inspector', icon: FlaskConical },
    { id: 'profile', label: 'Admin Profile', icon: User },
  ];

  const isConsoleTab = section === 'reports' || section === 'users' || section === 'scans';

  return (
    <div className="app-shell">
      {/* Admin Command Sidebar */}
      <aside
        className="sidebar-panel"
        style={{
          position: 'sticky',
          top: 0,
          height: '100vh',
          padding: 20,
          borderRight: '1px solid rgba(245, 158, 11, 0.22)',
          background: 'linear-gradient(180deg, rgba(16, 12, 28, 0.9), rgba(6, 11, 25, 0.88))',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #f59e0b, #ef4444)',
              display: 'grid',
              placeItems: 'center',
              color: '#0b0814',
              boxShadow: '0 0 26px rgba(245, 158, 11, 0.4)',
            }}
          >
            <Crown size={22} />
          </div>
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: 16 }}>
              AgroVision Admin
            </div>
            <div className="font-mono" style={{ fontSize: 10.5, color: '#fbbf24' }}>
              COMMAND CENTER
            </div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: active ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid transparent',
                  background: active
                    ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(239, 68, 68, 0.14))'
                    : 'transparent',
                  color: active ? '#fef3c7' : 'var(--text-muted)',
                  fontWeight: active ? 600 : 500,
                  fontSize: 13.5,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s ease',
                }}
              >
                <Icon size={17} color={active ? '#fbbf24' : '#94a3b8'} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Admin Identity Footer */}
        <div
          style={{
            padding: 14,
            borderRadius: 16,
            background: 'rgba(245, 158, 11, 0.06)',
            border: '1px solid rgba(245, 158, 11, 0.24)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#fbbf24', fontWeight: 700, letterSpacing: '0.05em' }}>
              ADMIN PROFILE
            </span>
            <ShieldCheck size={14} color="#fbbf24" />
          </div>
          <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6, wordBreak: 'break-all' }}>
            {user?.full_name || user?.email}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all', marginTop: 2 }}>
            {user?.email}
          </div>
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

      {/* Admin Main Area */}
      <main style={{ padding: '24px clamp(16px, 3vw, 34px)', maxWidth: 1260, width: '100%', margin: '0 auto' }}>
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
            <div
              className="holo-pill"
              style={{
                marginBottom: 8,
                borderColor: 'rgba(245, 158, 11, 0.45)',
                background: 'rgba(245, 158, 11, 0.12)',
                color: '#fde68a',
              }}
            >
              <Crown size={13} />
              Role-Based Admin Portal • Full CRUD & Telemetry
            </div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 'clamp(22px, 3vw, 30px)', color: '#fef3c7' }}>
              {section === 'reports' && 'Platform Telemetry & 20x Reports'}
              {section === 'users' && 'User Accounts & Role Management'}
              {section === 'scans' && 'Global Scan Audit & Verification'}
              {section === 'scanner' && 'Spectral Lab & Scan Inspector'}
              {section === 'profile' && 'Administrator Profile & Cloud Settings'}
            </h1>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {navItems.map(({ id, label }) => (
              <button
                key={`top-${id}`}
                type="button"
                onClick={() => setSection(id)}
                className="btn-ghost"
                style={{
                  padding: '8px 12px',
                  fontSize: 12,
                  borderColor: section === id ? '#f59e0b' : undefined,
                  background: section === id ? 'rgba(245,158,11,0.16)' : undefined,
                  color: section === id ? '#fde68a' : undefined,
                }}
              >
                {label}
              </button>
            ))}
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

        {/* Admin Console Sections (Reports / Users / Scans) */}
        {isConsoleTab && (
          <AdminConsole
            currentUser={user}
            diseases={diseases}
            activeTab={section}
            onTabChange={setSection}
            onInspectScan={handleInspectScan}
            onToast={showToast}
          />
        )}

        {/* Spectral Scanner / Inspector for Admin */}
        {section === 'scanner' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <ScannerDropzone
              file={file}
              previewUrl={previewUrl}
              analyzing={analyzing}
              onSelectFile={handleSelectFile}
              onAnalyze={handleAnalyze}
            />

            {inspectedScan && (
              <div className="glass-card" style={{ padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <div className="font-mono" style={{ fontSize: 12, color: '#7dd3fc' }}>
                      Scan #{inspectedScan.id} {inspectedScan.user_email ? `• Scanned by ${inspectedScan.user_email}` : ''}
                    </div>
                    <h2 className="font-display" style={{ margin: '6px 0 0', fontSize: 26 }}>
                      {inspectedScan.disease}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => api.downloadReport(inspectedScan.id)}
                  >
                    Download PDF Report
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 20, marginTop: 20 }}>
                  <div style={{ padding: 16, borderRadius: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <ConfidenceGauge value={inspectedScan.confidence} status={inspectedScan.status} />
                    <ProbabilityBars probabilities={inspectedScan.probabilities} activeDisease={inspectedScan.disease} />
                  </div>
                  <div style={{ padding: 16, borderRadius: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                    <SpectralCompareSlider
                      originalSrc={inspectedScan.previewLocalUrl || resolveAssetUrl(inspectedScan.image_url)}
                      heatmapSrc={inspectedScan.ndvi?.heatmap_data_url}
                      lesionSrc={inspectedScan.ndvi?.lesion_overlay_data_url}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, marginTop: 20 }}>
                  <div style={{ padding: 16, borderRadius: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                    <NdviScaleMeter mean={inspectedScan.ndvi?.mean ?? 0} zones={inspectedScan.ndvi?.zones ?? {}} />
                  </div>
                  {inspectedScan.ndvi?.histogram?.length > 0 && (
                    <div style={{ padding: 16, borderRadius: 16, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                      <NdviHistogram histogram={inspectedScan.ndvi.histogram} mean={inspectedScan.ndvi.mean} />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Admin Profile */}
        {section === 'profile' && (
          <ProfileView user={user} onUserUpdated={onUserUpdated} onToast={showToast} />
        )}
      </main>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            style={{
              position: 'fixed',
              bottom: 22,
              right: 22,
              zIndex: 60,
              padding: '12px 18px',
              borderRadius: 14,
              background: 'rgba(16, 12, 28, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              color: '#fef3c7',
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
