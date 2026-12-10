import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  Crown,
  LogOut,
  ShieldCheck,
  Users,
  User,
  X,
  Download,
} from 'lucide-react';
import { api, resolveAssetUrl } from '../services/api';
import AdminConsole from './AdminConsole';
import ProfileView from './ProfileView';
import ConfidenceGauge from './ConfidenceGauge';
import { NdviScaleMeter, ProbabilityBars } from './NdviCharts';
import SpectralCompareSlider from './SpectralCompareSlider';

/**
 * Dedicated Administrator Dashboard (Role-Based Access: role === 'admin').
 * Shows ONLY Admin features: 20x Platform Reports, User Management (CRUD),
 * Global Scan Audit & Inspection Modal, and Admin Profile.
 */
export default function AdminDashboardView({ user, onUserUpdated, onLogout }) {
  const [section, setSection] = useState('reports'); // 'reports' | 'users' | 'scans' | 'profile'
  const [diseases, setDiseases] = useState({});
  const [inspectedScan, setInspectedScan] = useState(null);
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
        zones: item.zones || {},
        heatmap_data_url: item.heatmap_data_url,
        lesion_overlay_data_url: item.lesion_overlay_data_url,
      },
      treatment: item.treatment,
      fertilizer: item.fertilizer,
      notes: item.notes || '',
      verified_by: item.verified_by || '',
      image_url: item.image_url,
    });
  };

  const navItems = [
    { id: 'reports', label: '20x Reports & KPIs', icon: BarChart3 },
    { id: 'users', label: 'User Management (CRUD)', icon: Users },
    { id: 'scans', label: 'All User Scans', icon: Activity },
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
          borderRight: '1px solid rgba(74, 222, 128, 0.24)',
          background: 'linear-gradient(180deg, rgba(4, 22, 14, 0.92), rgba(3, 13, 9, 0.9))',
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
              background: 'linear-gradient(135deg, #22c55e, #a3e635)',
              display: 'grid',
              placeItems: 'center',
              color: '#03130b',
              boxShadow: '0 0 28px rgba(74, 222, 128, 0.45)',
            }}
          >
            <Crown size={22} />
          </div>
          <div>
            <div className="font-display" style={{ fontWeight: 700, fontSize: 16, color: '#ecfdf5' }}>
              AgroVision Admin
            </div>
            <div className="font-mono" style={{ fontSize: 10.5, color: '#4ade80' }}>
              BIO-GREEN COMMAND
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
                  border: active ? '1px solid rgba(74, 222, 128, 0.48)' : '1px solid transparent',
                  background: active
                    ? 'linear-gradient(135deg, rgba(34, 197, 94, 0.24), rgba(163, 230, 53, 0.14))'
                    : 'transparent',
                  color: active ? '#ecfdf5' : 'var(--text-muted)',
                  fontWeight: active ? 600 : 500,
                  fontSize: 13.5,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s ease',
                }}
              >
                <Icon size={17} color={active ? '#a3e635' : '#86efacaa'} />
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
            background: 'rgba(34, 197, 94, 0.08)',
            border: '1px solid rgba(74, 222, 128, 0.26)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, color: '#4ade80', fontWeight: 700, letterSpacing: '0.05em' }}>
              ADMIN PROFILE
            </span>
            <ShieldCheck size={14} color="#a3e635" />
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
      <main className="main-content" style={{ padding: '20px clamp(12px, 3vw, 34px)', maxWidth: 1260, width: '100%', margin: '0 auto' }}>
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
            <div className="holo-pill" style={{ marginBottom: 8 }}>
              <Crown size={13} color="#a3e635" />
              Admin Only Console • User CRUD & 20x Reports
            </div>
            <h1 className="font-display gradient-text" style={{ margin: 0, fontSize: 'clamp(22px, 3vw, 30px)' }}>
              {section === 'reports' && 'Platform Telemetry & 20x Reports'}
              {section === 'users' && 'User Accounts & CRUD Management'}
              {section === 'scans' && 'Global Scan Audit & Verification'}
              {section === 'profile' && 'Administrator Profile & Cloud Settings'}
            </h1>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="top-nav-pills" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {navItems.map(({ id, label }) => (
                <button
                  key={`top-${id}`}
                  type="button"
                  onClick={() => setSection(id)}
                  className="btn-ghost"
                  style={{
                    padding: '8px 12px',
                    fontSize: 12,
                    borderColor: section === id ? '#4ade80' : undefined,
                    background: section === id ? 'rgba(34,197,94,0.18)' : undefined,
                    color: section === id ? '#ecfdf5' : undefined,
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

        {/* Admin Profile */}
        {section === 'profile' && (
          <ProfileView user={user} onUserUpdated={onUserUpdated} onToast={showToast} />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Admin Mobile Navigation">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={`mob-${id}`}
            type="button"
            className={section === id ? 'active' : ''}
            onClick={() => setSection(id)}
          >
            <Icon size={18} color={section === id ? '#a3e635' : '#86efacaa'} />
            <span>{label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {/* Admin Scan Inspection Modal */}
      <AnimatePresence>
        {inspectedScan && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 80,
              background: 'rgba(2, 10, 6, 0.82)',
              backdropFilter: 'blur(8px)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
              overflowY: 'auto',
            }}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="glass-card"
              style={{
                width: 'min(900px, 100%)',
                padding: 24,
                background: 'rgba(4, 20, 13, 0.96)',
                borderColor: 'rgba(74, 222, 128, 0.4)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div className="font-mono" style={{ fontSize: 12, color: '#4ade80' }}>
                    Scan #{inspectedScan.id} • Scanned by {inspectedScan.user_email || 'Unknown user'}
                  </div>
                  <h2 className="font-display" style={{ margin: '4px 0 0', fontSize: 24 }}>
                    {inspectedScan.disease}
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => api.downloadReport(inspectedScan.id)}
                    style={{ padding: '8px 14px', fontSize: 13 }}
                  >
                    <Download size={15} />
                    PDF Report
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: 8 }}
                    onClick={() => setInspectedScan(null)}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: 16, marginTop: 18 }}>
                <div style={{ padding: 16, borderRadius: 16, background: 'rgba(34,197,94,0.05)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <ConfidenceGauge value={inspectedScan.confidence} status={inspectedScan.status} />
                  <ProbabilityBars probabilities={inspectedScan.probabilities} activeDisease={inspectedScan.disease} />
                  <NdviScaleMeter mean={inspectedScan.ndvi?.mean ?? 0} zones={inspectedScan.ndvi?.zones ?? {}} />
                </div>

                <div style={{ padding: 16, borderRadius: 16, background: 'rgba(34,197,94,0.05)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <SpectralCompareSlider
                    originalSrc={resolveAssetUrl(inspectedScan.image_url)}
                    heatmapSrc={inspectedScan.ndvi?.heatmap_data_url}
                    lesionSrc={inspectedScan.ndvi?.lesion_overlay_data_url}
                  />
                  {inspectedScan.treatment && (
                    <div style={{ fontSize: 13, color: '#d1fae5', lineHeight: 1.5 }}>
                      <strong>Treatment:</strong> {inspectedScan.treatment}
                    </div>
                  )}
                  {inspectedScan.notes && (
                    <div style={{ fontSize: 12.5, color: '#a7f3d0', padding: 10, borderRadius: 10, background: 'rgba(34,197,94,0.1)' }}>
                      <strong>Notes:</strong> {inspectedScan.notes}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
              background: 'rgba(4, 22, 14, 0.96)',
              border: '1px solid rgba(74, 222, 128, 0.5)',
              color: '#ecfdf5',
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
