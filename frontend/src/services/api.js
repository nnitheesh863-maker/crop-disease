const DEFAULT_PROD_API = 'https://crop-disease-5e5a.onrender.com';
const RAW_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? DEFAULT_PROD_API : '')
)
  .trim()
  .replace(/\/+$/, '');

export const API_BASE = RAW_BASE;

const TOKEN_KEY = 'agrovision_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function resolveAssetUrl(path) {
  if (!path) return '';
  if (path.startsWith('data:') || path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `Request failed (${res.status})` };
  }

  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function downloadBlob(path, filename) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const api = {
  health: () => request('/api/health'),
  diseases: () => request('/api/diseases'),
  me: () => request('/api/me'),
  getProfile: () => request('/api/profile'),
  updateProfile: (payload) =>
    request('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  bootstrapAdmin: (adminKey = '') =>
    request('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ admin_key: adminKey }),
    }),

  login: (email, password) =>
    request('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (email, password, extra = {}) =>
    request('/api/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, ...extra }),
    }),
  logout: () => request('/api/logout', { method: 'POST' }),

  predict: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/api/predict', { method: 'POST', body: fd });
  },
  history: () => request('/api/history'),
  updateHistoryNotes: (id, notes) =>
    request(`/api/history/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    }),
  deleteHistory: (id) => request(`/api/history/${id}`, { method: 'DELETE' }),
  stats: () => request('/api/stats'),
  downloadReport: (id) => downloadBlob(`/api/report/${id}.pdf`, `crop_report_${id}.pdf`),

  // Admin Console Endpoints
  adminOverview: () => request('/api/admin/overview'),
  adminUsers: () => request('/api/admin/users'),
  adminCreateUser: (payload) =>
    request('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateUser: (id, payload) =>
    request(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminDeleteUser: (id) =>
    request(`/api/admin/users/${id}`, { method: 'DELETE' }),
  adminPredictions: () => request('/api/admin/predictions'),
  adminUpdatePrediction: (id, payload) =>
    request(`/api/admin/predictions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeletePrediction: (id) =>
    request(`/api/admin/predictions/${id}`, { method: 'DELETE' }),
  adminExportCsv: () =>
    downloadBlob('/api/admin/reports/export.csv', 'agrovision_all_scans_report.csv'),
};

export function generateSampleLeafFile(kind = 'healthy') {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createRadialGradient(240, 240, 40, 240, 240, 280);
  bg.addColorStop(0, '#16231a');
  bg.addColorStop(1, '#080e0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 480, 480);

  ctx.save();
  ctx.translate(240, 245);
  ctx.rotate(-0.28);

  const leafGrad = ctx.createLinearGradient(-130, -180, 130, 180);
  if (kind === 'healthy') {
    leafGrad.addColorStop(0, '#15803d');
    leafGrad.addColorStop(0.5, '#22c55e');
    leafGrad.addColorStop(1, '#166534');
  } else if (kind === 'rust') {
    leafGrad.addColorStop(0, '#4d7c0f');
    leafGrad.addColorStop(0.5, '#65a30d');
    leafGrad.addColorStop(1, '#3f6212');
  } else if (kind === 'blight') {
    leafGrad.addColorStop(0, '#3f6212');
    leafGrad.addColorStop(0.6, '#713f12');
    leafGrad.addColorStop(1, '#451a03');
  } else {
    leafGrad.addColorStop(0, '#16a34a');
    leafGrad.addColorStop(1, '#14532d');
  }

  ctx.beginPath();
  ctx.moveTo(0, -185);
  ctx.bezierCurveTo(145, -110, 155, 85, 0, 185);
  ctx.bezierCurveTo(-155, 85, -145, -110, 0, -185);
  ctx.closePath();
  ctx.fillStyle = leafGrad;
  ctx.fill();
  ctx.clip();

  ctx.strokeStyle = 'rgba(187, 247, 208, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -185);
  ctx.lineTo(0, 185);
  ctx.stroke();

  ctx.lineWidth = 2;
  for (let y = -120; y <= 120; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(55, y - 16, 115, y - 34);
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(-55, y - 16, -115, y - 34);
    ctx.stroke();
  }

  if (kind === 'rust') {
    for (let i = 0; i < 65; i++) {
      const x = Math.sin(i * 19.3) * 95;
      const y = Math.cos(i * 7.7) * 140;
      const r = 4 + (i % 7);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(234, 88, 12, 0.88)' : 'rgba(180, 83, 9, 0.85)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'blight') {
    for (let i = 0; i < 18; i++) {
      const x = Math.sin(i * 11.1) * 85;
      const y = Math.cos(i * 15.7) * 125;
      const r = 14 + (i % 16);
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(41, 24, 12, 0.95)');
      g.addColorStop(0.6, 'rgba(120, 53, 15, 0.8)');
      g.addColorStop(1, 'rgba(234, 179, 8, 0.45)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'mildew') {
    for (let i = 0; i < 38; i++) {
      const x = Math.sin(i * 23.4) * 90;
      const y = Math.cos(i * 13.9) * 135;
      const r = 10 + (i % 14);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(248, 250, 252, 0.92)');
      g.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(new File([blob], `sample_${kind}_leaf.png`, { type: 'image/png' }));
    }, 'image/png');
  });
}
