import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import ParticleTerrainCanvas from './components/ParticleTerrainCanvas';
import AuthView from './components/AuthView';
import DashboardView from './components/DashboardView';
import AdminDashboardView from './components/AdminDashboardView';
import Loading3DCropScreen from './components/Loading3DCropScreen';
import { api, getToken, setToken } from './services/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [transitionMsg, setTransitionMsg] = useState('');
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

  const handleAuthenticated = (userObj) => {
    setTransitionMsg(
      userObj?.role === 'admin'
        ? 'Admin Key Verified • Loading 3D Green Command Center…'
        : 'Launching 3D Crop Pathology Studio…'
    );
    setShowSplash(true);
    setUser(userObj);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors during logout
    }
    setToken('');
    setUser(null);
  };

  const isBooting = checking || showSplash;

  return (
    <>
      <div className="aurora-bg" />
      <div className="aurora-orb aurora-orb-1" />
      <div className="aurora-orb aurora-orb-2" />
      <ParticleTerrainCanvas />

      <AnimatePresence>
        {isBooting && (
          <Loading3DCropScreen
            message={transitionMsg}
            onComplete={() => {
              setShowSplash(false);
              setTransitionMsg('');
            }}
          />
        )}
      </AnimatePresence>

      {!isBooting &&
        (user ? (
          user.role === 'admin' ? (
            <AdminDashboardView user={user} onUserUpdated={setUser} onLogout={handleLogout} />
          ) : (
            <DashboardView user={user} onUserUpdated={setUser} onLogout={handleLogout} />
          )
        ) : (
          <AuthView onAuthenticated={handleAuthenticated} backendOnline={backendOnline} />
        ))}
    </>
  );
}
