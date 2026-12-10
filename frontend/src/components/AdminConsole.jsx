import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Crown,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { api, resolveAssetUrl } from '../services/api';
import Crop3DShowcase from './Crop3DShowcase';

const DISEASE_COLORS = {
  Healthy: '#22c55e',
  'Leaf Blight': '#f97316',
  Rust: '#ef4444',
  'Powdery Mildew': '#a855f7',
  'Bacterial Spot': '#eab308',
  'Mosaic Virus': '#38bdf8',
};

function DiseaseDonutChart({ breakdown = {} }) {
  const [hovered, setHovered] = useState(null);
  const entries = Object.entries(breakdown).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((acc, [, v]) => acc + v, 0);

  const size = 190;
  const stroke = 26;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  let cumulative = 0;
  const segments = entries.map(([name, count]) => {
    const pct = total ? count / total : 0;
    const len = pct * circ;
    const offset = -cumulative * circ;
    cumulative += pct;
    return {
      name,
      count,
      pct: pct * 100,
      len,
      offset,
      color: DISEASE_COLORS[name] || '#38bdf8',
    };
  });

  const activeSeg = segments.find((s) => s.name === hovered);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={stroke}
          />
          {segments.map((seg, i) => (
            <motion.circle
              key={seg.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={hovered === seg.name ? stroke + 5 : stroke}
              strokeDasharray={`${seg.len} ${circ - seg.len}`}
              strokeDashoffset={seg.offset}
              initial={{ opacity: 0 }}
              animate={{ opacity: hovered && hovered !== seg.name ? 0.35 : 1 }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              onMouseEnter={() => setHovered(seg.name)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
            />
          ))}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <span className="font-display" style={{ fontSize: 26, fontWeight: 700, color: activeSeg?.color || '#f8fafc' }}>
            {activeSeg ? activeSeg.count : total}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: 100 }}>
            {activeSeg ? activeSeg.name : 'Total Scans'}
          </span>
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 180, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {segments.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No scan data yet.</div>
        ) : (
          segments.map((s) => (
            <div
              key={s.name}
              onMouseEnter={() => setHovered(s.name)}
              onMouseLeave={() => setHovered(null)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 10px',
                borderRadius: 10,
                cursor: 'pointer',
                background: hovered === s.name ? 'rgba(255,255,255,0.06)' : 'transparent',
                fontSize: 12.5,
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.color }} />
                <span>{s.name}</span>
              </span>
              <span className="font-mono" style={{ color: s.color, fontWeight: 600 }}>
                {s.count} ({s.pct.toFixed(0)}%)
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function DailyActivityChart({ daily = [] }) {
  const [hoverDay, setHoverDay] = useState(null);
  const maxTotal = Math.max(1, ...daily.map((d) => d.total));

  if (daily.length === 0) {
    return (
      <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        Activity timeline will populate as users run scans.
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Scan Velocity (Healthy vs Alert)</span>
        <span className="font-mono" style={{ fontSize: 11.5, color: '#7dd3fc' }}>
          {hoverDay
            ? `${hoverDay.date}: ${hoverDay.healthy} healthy / ${hoverDay.unhealthy} alert`
            : `Last ${daily.length} active days`}
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${daily.length}, 1fr)`,
          gap: 8,
          height: 156,
          alignItems: 'end',
          padding: '14px 12px 8px',
          borderRadius: 14,
          background: 'rgba(5, 10, 24, 0.72)',
          border: '1px solid rgba(148,163,184,0.14)',
        }}
      >
        {daily.map((d, i) => {
          const hPct = (d.healthy / maxTotal) * 100;
          const uPct = (d.unhealthy / maxTotal) * 100;
          return (
            <div
              key={d.date}
              onMouseEnter={() => setHoverDay(d)}
              onMouseLeave={() => setHoverDay(null)}
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                gap: 2,
                cursor: 'pointer',
              }}
            >
              {d.unhealthy > 0 && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(6, uPct)}%` }}
                  transition={{ duration: 0.5, delay: i * 0.03 }}
                  style={{
                    width: '100%',
                    borderRadius: '4px 4px 2px 2px',
                    background: 'linear-gradient(180deg, #fb923c, #ef4444)',
                  }}
                />
              )}
              {d.healthy > 0 && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(6, hPct)}%` }}
                  transition={{ duration: 0.5, delay: i * 0.03 }}
                  style={{
                    width: '100%',
                    borderRadius: '4px 4px 2px 2px',
                    background: 'linear-gradient(180deg, #4ade80, #22c55e)',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="font-mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6 }}>
        <span>{daily[0]?.date}</span>
        <span>{daily[daily.length - 1]?.date}</span>
      </div>
    </div>
  );
}

export default function AdminConsole({
  currentUser,
  diseases = {},
  activeTab,
  onTabChange,
  onInspectScan,
  onToast,
}) {
  const [internalSubTab, setInternalSubTab] = useState('reports');
  const subTab = activeTab || internalSubTab;
  const setSubTab = (next) => {
    setInternalSubTab(next);
    if (onTabChange) onTabChange(next);
  };
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [scanSearch, setScanSearch] = useState('');
  const [scanUserFilter, setScanUserFilter] = useState('all');

  // Modals state
  const [userModal, setUserModal] = useState(null); // null | { mode: 'create'|'edit', data: ... }
  const [scanModal, setScanModal] = useState(null); // null | prediction obj
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, us, preds] = await Promise.all([
        api.adminOverview(),
        api.adminUsers(),
        api.adminPredictions(),
      ]);
      setOverview(ov);
      setUsers(Array.isArray(us) ? us : []);
      setPredictions(Array.isArray(preds) ? preds : []);
    } catch (err) {
      onToast(err.message || 'Failed to load admin telemetry');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const q = userSearch.trim().toLowerCase();
      const matchesQ =
        !q ||
        u.email.toLowerCase().includes(q) ||
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.farm_location || '').toLowerCase().includes(q);
      return matchesRole && matchesQ;
    });
  }, [users, userSearch, roleFilter]);

  const filteredScans = useMemo(() => {
    return predictions.filter((p) => {
      const matchesUser = scanUserFilter === 'all' || String(p.user_id) === scanUserFilter;
      const q = scanSearch.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.disease.toLowerCase().includes(q) ||
        (p.user_email || '').toLowerCase().includes(q) ||
        String(p.id).includes(q);
      return matchesUser && matchesQ;
    });
  }, [predictions, scanSearch, scanUserFilter]);

  const handleSaveUserModal = async (e) => {
    e.preventDefault();
    if (!userModal) return;
    const { mode, data } = userModal;
    try {
      if (mode === 'create') {
        await api.adminCreateUser(data);
        onToast(`Created ${data.role} account for ${data.email}`);
      } else {
        const payload = {
          full_name: data.full_name,
          farm_location: data.farm_location,
          role: data.role,
          status: data.status,
        };
        if (data.password && data.password.trim()) {
          payload.password = data.password.trim();
        }
        await api.adminUpdateUser(data.id, payload);
        onToast(`Updated user ${data.email}`);
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      onToast(err.message || 'User operation failed');
    }
  };

  const handleDeleteUserConfirmed = async () => {
    if (!confirmDeleteUser) return;
    try {
      const res = await api.adminDeleteUser(confirmDeleteUser.id);
      onToast(`Deleted ${confirmDeleteUser.email} and ${res.deleted_scans} scans.`);
      setConfirmDeleteUser(null);
      loadAll();
    } catch (err) {
      onToast(err.message || 'Failed to delete user');
    }
  };

  const handleQuickToggleStatus = async (u) => {
    const nextStatus = u.status === 'suspended' ? 'active' : 'suspended';
    try {
      await api.adminUpdateUser(u.id, { status: nextStatus });
      onToast(`${u.email} is now ${nextStatus}.`);
      loadAll();
    } catch (err) {
      onToast(err.message || 'Status update failed');
    }
  };

  const handleSaveScanModal = async (e) => {
    e.preventDefault();
    if (!scanModal) return;
    try {
      await api.adminUpdatePrediction(scanModal.id, {
        disease: scanModal.disease,
        treatment: scanModal.treatment,
        fertilizer: scanModal.fertilizer,
        notes: scanModal.notes,
      });
      onToast(`Verified & updated scan #${scanModal.id}`);
      setScanModal(null);
      loadAll();
    } catch (err) {
      onToast(err.message || 'Failed to update scan');
    }
  };

  const handleDeleteScan = async (id) => {
    try {
      await api.adminDeletePrediction(id);
      onToast(`Deleted scan #${id}`);
      loadAll();
    } catch (err) {
      onToast(err.message || 'Delete failed');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Sub-navigation + Export Action */}
      <div className="glass-card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'reports', label: '20x Reports & Telemetry', icon: BarChart3 },
            { id: 'users', label: `User Management (${users.length})`, icon: Users },
            { id: 'scans', label: `All User Scans (${predictions.length})`, icon: Activity },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className="btn-ghost"
              style={{
                borderColor: subTab === id ? '#4ade80' : undefined,
                background: subTab === id ? 'rgba(34,197,94,0.18)' : undefined,
                color: subTab === id ? '#ecfdf5' : undefined,
              }}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => api.adminExportCsv().catch((e) => onToast(e.message))}
          style={{ padding: '9px 16px', fontSize: 13 }}
        >
          <FileSpreadsheet size={16} />
          Export CSV Report
        </button>
      </div>

      {/* SUBTAB 1: 20X REPORTS & TELEMETRY */}
      {subTab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Global KPI Row */}
          <div className="kpi-grid">
            {[
              { label: 'Registered Users', val: overview?.total_users ?? 0, sub: `${overview?.total_admins ?? 0} Admins`, icon: Users, color: '#4ade80' },
              { label: 'Platform Total Scans', val: overview?.total_scans ?? 0, sub: `${overview?.unhealthy_count ?? 0} Alerts`, icon: Activity, color: '#a3e635' },
              { label: 'Global Healthy Rate', val: `${overview?.healthy_rate ?? 0}%`, sub: `${overview?.healthy_count ?? 0} Healthy`, icon: CheckCircle2, color: '#22c55e' },
              { label: 'Storage Engine', val: (overview?.database || 'sqlite').toUpperCase(), sub: `Avg NDVI ${overview?.avg_ndvi ?? 0}`, icon: Database, color: '#2dd4bf' },
            ].map(({ label, val, sub, icon: Icon, color }) => (
              <div key={label} className="glass-card glass-card-interactive" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</span>
                  <Icon size={17} color={color} />
                </div>
                <div className="font-display" style={{ fontSize: 26, fontWeight: 700, color, marginTop: 6 }}>
                  {loading ? '…' : val}
                </div>
                <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  {sub}
                </div>
              </div>
            ))}
          </div>

          {/* Charts + Live 3D Crop Bio-Twin Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: 16 }}>
            <div className="glass-card" style={{ padding: 22 }}>
              <h3 className="font-display" style={{ margin: '0 0 16px', fontSize: 17 }}>
                Global Pathology Distribution
              </h3>
              <DiseaseDonutChart breakdown={overview?.disease_breakdown || {}} />
            </div>

            <div className="glass-card" style={{ padding: 22 }}>
              <h3 className="font-display" style={{ margin: '0 0 14px', fontSize: 17 }}>
                Daily Diagnostic Velocity
              </h3>
              <DailyActivityChart daily={overview?.daily_activity || []} />
            </div>

            <Crop3DShowcase
              title="3D Canopy Telemetry Twin"
              subtitle="Live chlorophyll & NIR reflection matrix"
            />
          </div>

          {/* Who Scanned How Much Leaderboard */}
          <div className="glass-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <h3 className="font-display" style={{ margin: 0, fontSize: 18 }}>
                User Scan Activity & Agronomist Breakdown
              </h3>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Click any user to inspect all their scans
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                    <th style={{ padding: '10px 8px' }}>User</th>
                    <th style={{ padding: '10px 8px' }}>Role</th>
                    <th style={{ padding: '10px 8px' }}>Total Scans</th>
                    <th style={{ padding: '10px 8px' }}>Healthy Ratio</th>
                    <th style={{ padding: '10px 8px' }}>Avg NDVI</th>
                    <th style={{ padding: '10px 8px' }}>Last Scan</th>
                    <th style={{ padding: '10px 8px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.top_scanners || []).map((u) => {
                    const hr = u.scan_count ? ((u.healthy_count / u.scan_count) * 100).toFixed(0) : '0';
                    return (
                      <tr key={u.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                        <td style={{ padding: '12px 8px' }}>
                          <div style={{ fontWeight: 600 }}>{u.full_name || u.email}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{u.email}</div>
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: 11,
                              padding: '3px 8px',
                              borderRadius: 999,
                              background: u.role === 'admin' ? 'rgba(245,158,11,0.16)' : 'rgba(56,189,248,0.14)',
                              color: u.role === 'admin' ? '#fde68a' : '#7dd3fc',
                            }}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="font-mono" style={{ padding: '12px 8px', fontWeight: 700 }}>
                          {u.scan_count}
                        </td>
                        <td className="font-mono" style={{ padding: '12px 8px', color: '#4ade80' }}>
                          {hr}%
                        </td>
                        <td className="font-mono" style={{ padding: '12px 8px' }}>
                          {Number(u.avg_ndvi || 0).toFixed(3)}
                        </td>
                        <td className="font-mono" style={{ padding: '12px 8px', fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {u.last_scan_at || '—'}
                        </td>
                        <td style={{ padding: '12px 8px' }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => {
                              setScanUserFilter(String(u.id));
                              setSubTab('scans');
                            }}
                          >
                            <Eye size={13} />
                            View Scans
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: USER MANAGEMENT (FULL CRUD) */}
      {subTab === 'users' && (
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', flex: 1 }}>
              <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
                <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  className="input-field"
                  style={{ paddingLeft: 38 }}
                  placeholder="Search users by email, name, location…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              {['all', 'admin', 'user'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className="btn-ghost"
                  style={{
                    textTransform: 'capitalize',
                    borderColor: roleFilter === r ? '#38bdf8' : undefined,
                    background: roleFilter === r ? 'rgba(56,189,248,0.16)' : undefined,
                  }}
                >
                  {r}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={() =>
                setUserModal({
                  mode: 'create',
                  data: { email: '', password: '', full_name: '', farm_location: '', role: 'user', status: 'active' },
                })
              }
            >
              <UserPlus size={16} />
              Create User
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 14 }}>
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className="glass-card glass-card-interactive"
                  style={{
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderColor: u.status === 'suspended' ? 'rgba(239,68,68,0.35)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: 13,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          fontWeight: 700,
                          color: '#03130b',
                          background: u.role === 'admin'
                            ? 'linear-gradient(135deg, #f59e0b, #ef4444)'
                            : 'linear-gradient(135deg, #22c55e, #38bdf8)',
                        }}
                      >
                        {(u.full_name || u.email || 'U')[0].toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.full_name || u.email.split('@')[0]} {isSelf && <span style={{ fontSize: 11, color: '#4ade80' }}>(You)</span>}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.email}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: 10.5,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: u.role === 'admin' ? 'rgba(245,158,11,0.16)' : 'rgba(56,189,248,0.16)',
                          color: u.role === 'admin' ? '#fde68a' : '#7dd3fc',
                        }}
                      >
                        {u.role.toUpperCase()}
                      </span>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: 10,
                          color: u.status === 'suspended' ? '#fca5a5' : '#4ade80',
                        }}
                      >
                        ● {u.status}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: 12 }}>
                    <div style={{ padding: 8, borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>Scans</div>
                      <div className="font-mono" style={{ fontWeight: 700, marginTop: 2 }}>{u.scan_count}</div>
                    </div>
                    <div style={{ padding: 8, borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>Healthy</div>
                      <div className="font-mono" style={{ fontWeight: 700, color: '#4ade80', marginTop: 2 }}>{u.healthy_count}</div>
                    </div>
                    <div style={{ padding: 8, borderRadius: 10, background: 'rgba(255,255,255,0.03)' }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>Avg NDVI</div>
                      <div className="font-mono" style={{ fontWeight: 700, marginTop: 2 }}>{Number(u.avg_ndvi || 0).toFixed(2)}</div>
                    </div>
                  </div>

                  {u.farm_location && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Plot: {u.farm_location}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
                      onClick={() => setUserModal({ mode: 'edit', data: { ...u, password: '' } })}
                    >
                      <Edit3 size={13} />
                      Edit
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '8px 10px', fontSize: 12 }}
                          onClick={() => handleQuickToggleStatus(u)}
                          title={u.status === 'suspended' ? 'Reactivate user' : 'Suspend user'}
                        >
                          {u.status === 'suspended' ? <UserCheck size={14} color="#4ade80" /> : <UserX size={14} color="#fbbf24" />}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '8px 10px', fontSize: 12, color: '#fca5a5' }}
                          onClick={() => setConfirmDeleteUser(u)}
                          title="Delete user & all their scans"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: ALL PLATFORM SCANS (GLOBAL CRUD) */}
      {subTab === 'scans' && (
        <div className="glass-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }} />
              <input
                className="input-field"
                style={{ paddingLeft: 38 }}
                placeholder="Search by user email, disease, scan #…"
                value={scanSearch}
                onChange={(e) => setScanSearch(e.target.value)}
              />
            </div>

            <select
              className="input-field"
              style={{ width: 'auto', minWidth: 210 }}
              value={scanUserFilter}
              onChange={(e) => setScanUserFilter(e.target.value)}
            >
              <option value="all">All Users ({predictions.length} scans)</option>
              {users.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.email} ({u.scan_count})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 14 }}>
            {filteredScans.map((p) => (
              <div key={p.id} className="glass-card glass-card-interactive" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <img
                    src={p.heatmap_data_url || resolveAssetUrl(p.image_url)}
                    alt={p.disease}
                    style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', background: '#050914', border: '1px solid var(--border)' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="font-mono" style={{ fontSize: 11, color: '#7dd3fc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        #{p.id} • {p.user_email || `User ${p.user_id}`}
                      </span>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: 11,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: p.status === 'healthy' ? 'rgba(34,197,94,0.16)' : 'rgba(249,115,22,0.16)',
                          color: p.status === 'healthy' ? '#4ade80' : '#fb923c',
                        }}
                      >
                        {p.confidence.toFixed(1)}%
                      </span>
                    </div>
                    <div className="font-display" style={{ fontSize: 16, fontWeight: 700, marginTop: 3 }}>
                      {p.disease}
                    </div>
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      NDVI {p.ndvi_mean !== null ? p.ndvi_mean.toFixed(3) : 'n/a'} • {p.created_at}
                    </div>
                  </div>
                </div>

                {(p.notes || p.verified_by) && (
                  <div style={{ fontSize: 12, padding: '8px 10px', borderRadius: 10, background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)' }}>
                    {p.verified_by && <div style={{ color: '#7dd3fc', fontSize: 11, fontWeight: 600 }}>✓ Verified by {p.verified_by}</div>}
                    {p.notes && <div style={{ color: '#e2e8f0', marginTop: 2 }}>{p.notes}</div>}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ flex: 1, padding: '7px 10px', fontSize: 12 }}
                    onClick={() => onInspectScan(p)}
                  >
                    <Eye size={13} />
                    Inspect
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    onClick={() => setScanModal({ ...p })}
                    title="Verify / Edit Scan"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    onClick={() => api.downloadReport(p.id)}
                    title="Download PDF Report"
                  >
                    <Download size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '7px 10px', fontSize: 12, color: '#fca5a5' }}
                    onClick={() => handleDeleteScan(p.id)}
                    title="Delete Scan"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT USER */}
      <AnimatePresence>
        {userModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(4,8,18,0.78)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', padding: 16 }}
          >
            <motion.form
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onSubmit={handleSaveUserModal}
              className="glass-card"
              style={{ width: 'min(460px, 100%)', padding: 26, display: 'flex', flexDirection: 'column', gap: 14, background: 'rgba(10,18,38,0.96)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>
                  {userModal.mode === 'create' ? 'Create New User' : `Edit ${userModal.data.email}`}
                </h3>
                <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={() => setUserModal(null)}>
                  <X size={16} />
                </button>
              </div>

              {userModal.mode === 'create' && (
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Email *</label>
                  <input
                    className="input-field"
                    type="email"
                    required
                    value={userModal.data.email}
                    onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, email: e.target.value } })}
                  />
                </div>
              )}

              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {userModal.mode === 'create' ? 'Password (min 6) *' : 'Reset Password (optional)'}
                </label>
                <input
                  className="input-field"
                  type="password"
                  required={userModal.mode === 'create'}
                  minLength={6}
                  placeholder={userModal.mode === 'edit' ? 'Leave blank to keep unchanged' : ''}
                  value={userModal.data.password || ''}
                  onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, password: e.target.value } })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Full Name</label>
                  <input
                    className="input-field"
                    value={userModal.data.full_name || ''}
                    onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, full_name: e.target.value } })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Farm Location</label>
                  <input
                    className="input-field"
                    value={userModal.data.farm_location || ''}
                    onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, farm_location: e.target.value } })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Role</label>
                  <select
                    className="input-field"
                    value={userModal.data.role}
                    onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })}
                  >
                    <option value="user">User (Agronomist)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Account Status</label>
                  <select
                    className="input-field"
                    value={userModal.data.status}
                    onChange={(e) => setUserModal({ ...userModal, data: { ...userModal.data, status: e.target.value } })}
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn-primary" style={{ marginTop: 6 }}>
                <Plus size={16} />
                {userModal.mode === 'create' ? 'Create Account' : 'Save User Changes'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: CONFIRM DELETE USER */}
      <AnimatePresence>
        {confirmDeleteUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(4,8,18,0.78)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', padding: 16 }}
          >
            <div className="glass-card" style={{ width: 'min(420px, 100%)', padding: 24, background: 'rgba(15,20,38,0.98)', borderColor: 'rgba(239,68,68,0.45)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fca5a5', marginBottom: 10 }}>
                <ShieldAlert size={22} />
                <h3 className="font-display" style={{ margin: 0 }}>Delete User Account?</h3>
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                This permanently deletes <strong>{confirmDeleteUser.email}</strong> and all <strong>{confirmDeleteUser.scan_count}</strong> of their stored crop scans from MongoDB/database.
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
                <button type="button" className="btn-ghost" onClick={() => setConfirmDeleteUser(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff' }}
                  onClick={handleDeleteUserConfirmed}
                >
                  <Trash2 size={15} />
                  Delete Permanently
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL: VERIFY / EDIT SCAN */}
      <AnimatePresence>
        {scanModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(4,8,18,0.78)', backdropFilter: 'blur(6px)', display: 'grid', placeItems: 'center', padding: 16 }}
          >
            <motion.form
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onSubmit={handleSaveScanModal}
              className="glass-card"
              style={{ width: 'min(480px, 100%)', padding: 26, display: 'flex', flexDirection: 'column', gap: 14, background: 'rgba(10,18,38,0.96)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="font-display" style={{ margin: 0, fontSize: 19 }}>
                  Verify & Annotate Scan #{scanModal.id}
                </h3>
                <button type="button" className="btn-ghost" style={{ padding: 6 }} onClick={() => setScanModal(null)}>
                  <X size={16} />
                </button>
              </div>

              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Diagnosis Classification</label>
                <select
                  className="input-field"
                  value={scanModal.disease}
                  onChange={(e) => setScanModal({ ...scanModal, disease: e.target.value })}
                >
                  {Object.keys(diseases).length > 0
                    ? Object.keys(diseases).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))
                    : ['Healthy', 'Leaf Blight', 'Rust', 'Powdery Mildew', 'Bacterial Spot', 'Mosaic Virus'].map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Treatment Guidance</label>
                <textarea
                  className="input-field"
                  rows={2}
                  value={scanModal.treatment || ''}
                  onChange={(e) => setScanModal({ ...scanModal, treatment: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Agronomist Notes</label>
                <textarea
                  className="input-field"
                  rows={3}
                  placeholder="Field verification notes, dosage instructions, follow-up date…"
                  value={scanModal.notes || ''}
                  onChange={(e) => setScanModal({ ...scanModal, notes: e.target.value })}
                />
              </div>

              <button type="submit" className="btn-primary">
                <ShieldCheck size={16} />
                Save Verification & Notes
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
