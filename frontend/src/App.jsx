import { useEffect, useState } from 'react';
import ParticleTerrainCanvas from './components/ParticleTerrainCanvas';
import AuthView from './components/AuthView';
import DashboardView from './components/DashboardView';
import AdminDashboardView from './components/AdminDashboardView';
import { api, getToken, setToken } from './services/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [backendOnline, setBackendOnline] = useState(false);

  useEffect(() => {
    api
      .health()
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));

    if (!getToken()) {
      setChecking(false);
      return;
    }

    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setToken(''))
      .finally(() => setChecking(false));
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors during logout
    }
    setToken('');
    setUser(null);
  };

  return (
    <>
      <div className="aurora-bg" />
      <div className="aurora-orb aurora-orb-1" />
      <div className="aurora-orb aurora-orb-2" />
      <ParticleTerrainCanvas />

      {checking ? (
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            color: '#94a3b8',
            fontFamily: 'var(--font-mono)',
            fontSize: 13,
          }}
        >
          Initializing AgroVision Spectral Engine…
        </div>
      ) : user ? (
        user.role === 'admin' ? (
          <AdminDashboardView user={user} onUserUpdated={setUser} onLogout={handleLogout} />
        ) : (
          <DashboardView user={user} onUserUpdated={setUser} onLogout={handleLogout} />
        )
      ) : (
        <AuthView onAuthenticated={setUser} backendOnline={backendOnline} />
      )}
    </>
  );
}
