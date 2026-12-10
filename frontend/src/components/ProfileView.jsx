import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Database, MapPin, Save, ShieldCheck, User, KeyRound } from 'lucide-react';
import { api } from '../services/api';

export default function ProfileView({ user, onUserUpdated, onToast }) {
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [farmLocation, setFarmLocation] = useState(user?.farm_location || '');
  const [password, setPassword] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [meta, setMeta] = useState({ database: 'mongodb', scan_count: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getProfile()
      .then((res) => {
        setMeta({
          database: res.database || 'sqlite',
          scan_count: res.scan_count || 0,
        });
        if (res.user) {
          setFullName(res.user.full_name || '');
          setFarmLocation(res.user.farm_location || '');
          onUserUpdated(res.user);
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { full_name: fullName, farm_location: farmLocation };
      if (password.trim()) payload.password = password.trim();
      const res = await api.updateProfile(payload);
      onUserUpdated(res.user);
      setPassword('');
      onToast('Profile updated successfully.');
    } catch (err) {
      onToast(err.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleClaimAdmin = async (e) => {
    e.preventDefault();
    try {
      const res = await api.bootstrapAdmin(adminKey.trim());
      onUserUpdated(res.user);
      setAdminKey('');
      onToast('Private key verified! Switching to Admin Green Dashboard.');
    } catch (err) {
      onToast(err.message || 'Invalid private Admin key');
    }
  };

  const isAdmin = user?.role === 'admin';

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
      {/* Identity Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card"
        style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: isAdmin
                ? 'linear-gradient(135deg, #22c55e, #a3e635)'
                : 'linear-gradient(135deg, #10b981, #2dd4bf)',
              display: 'grid',
              placeItems: 'center',
              color: '#03130b',
              fontWeight: 700,
              fontSize: 24,
              boxShadow: '0 0 28px rgba(34, 197, 94, 0.35)',
            }}
          >
            {(user?.full_name || user?.email || 'U')[0].toUpperCase()}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="font-display" style={{ margin: 0, fontSize: 21 }}>
                {user?.full_name || 'Agronomist Profile'}
              </h2>
              <span className="holo-pill" style={{ padding: '3px 10px', fontSize: 11 }}>
                {isAdmin ? <Crown size={12} /> : <User size={12} />}
                {isAdmin ? 'Admin' : 'Standard User'}
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {user?.email}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ padding: 14, borderRadius: 14, background: 'rgba(34,197,94,0.06)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Database size={13} color="#4ade80" />
              Cloud Storage
            </div>
            <div className="font-mono" style={{ fontSize: 15, fontWeight: 700, marginTop: 6, color: '#4ade80', textTransform: 'uppercase' }}>
              {meta.database}
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 14, background: 'rgba(34,197,94,0.06)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={13} color="#a3e635" />
              Your Total Scans
            </div>
            <div className="font-display" style={{ fontSize: 20, fontWeight: 700, marginTop: 4, color: '#bef264' }}>
              {meta.scan_count}
            </div>
          </div>
        </div>

        {!isAdmin && (
          <form
            onSubmit={handleClaimAdmin}
            style={{
              padding: 16,
              borderRadius: 16,
              background: 'rgba(34, 197, 94, 0.08)',
              border: '1px solid rgba(74, 222, 128, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600, color: '#bbf7d0', display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={14} color="#a3e635" />
              Unlock Admin Console with Private Key
            </div>
            <input
              className="input-field"
              type="password"
              required
              placeholder="Enter private Admin key"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
            />
            <button type="submit" className="btn-primary">
              <Crown size={15} />
              Activate Admin Role
            </button>
          </form>
        )}
      </motion.div>

      {/* Profile Update Form */}
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.06 }}
        onSubmit={handleSave}
        className="glass-card"
        style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <h3 className="font-display" style={{ margin: 0, fontSize: 20 }}>
          Edit Profile Settings
        </h3>

        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            <User size={13} />
            Full Name
          </label>
          <input
            className="input-field"
            placeholder="Dr. Nitheesh Kumar"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            <MapPin size={13} />
            Farm / Region Location
          </label>
          <input
            className="input-field"
            placeholder="Coimbatore Block A • Plot 14"
            value={farmLocation}
            onChange={(e) => setFarmLocation(e.target.value)}
          />
        </div>

        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
            <KeyRound size={13} />
            New Password (leave blank to keep current)
          </label>
          <input
            className="input-field"
            type="password"
            minLength={6}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary" disabled={saving} style={{ marginTop: 4 }}>
          <Save size={16} />
          {saving ? 'Saving to Cloud…' : 'Save Profile Changes'}
        </button>
      </motion.form>
    </div>
  );
}
