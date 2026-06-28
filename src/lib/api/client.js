

import axios from 'axios';
import { getLanguage } from '../../i18n';

const BASE = (import.meta.env.VITE_API_BASE || 'https://api.example.com/api/v1').replace(/\/+$/, '');

let accessToken = null;
let refreshToken = null;
let refreshing = null;
const listeners = new Set();
let _onForcedLogout = null;

export function setForcedLogoutHandler(fn) { _onForcedLogout = fn; }

export function getAccessToken() { return accessToken; }
export function getRefreshToken() { return refreshToken; }
export function isAuthenticated() { return !!accessToken; }

export function onAuthChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function notify() {
  for (const cb of listeners) {
    try { cb({ access: accessToken, refresh: refreshToken }); } catch {}
  }
}

export async function loadTokens() {
  try {
    const a = await window.electronAPI?.secureStore?.get?.('auth.access');
    const r = await window.electronAPI?.secureStore?.get?.('auth.refresh');
    accessToken = a || null;
    refreshToken = r || null;
  } catch {}
  notify();
}

export async function setTokens(access, refresh) {
  accessToken = access || null;
  refreshToken = refresh || null;
  try {
    if (access) await window.electronAPI?.secureStore?.set?.('auth.access', access);
    else await window.electronAPI?.secureStore?.delete?.('auth.access');
    if (refresh) await window.electronAPI?.secureStore?.set?.('auth.refresh', refresh);
    else await window.electronAPI?.secureStore?.delete?.('auth.refresh');
  } catch {}
  notify();
}

export async function clearTokens() {
  await setTokens(null, null);
}

export const api = axios.create({ baseURL: BASE, timeout: 20000 });

api.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  try {
    const lang = getLanguage();
    if (lang) {
      cfg.headers['Accept-Language'] = lang;
    }
  } catch (e) {
    console.error('[API] Failed to inject language header:', e);
  }
  return cfg;
});

async function doRefresh() {
  if (!refreshToken) throw new Error('NO_REFRESH');
  const res = await axios.post(`${BASE}/auth/refresh`, { refresh: refreshToken }, { timeout: 15000 });
  const { access, refresh, user } = res.data || {};
  if (!access) throw new Error('REFRESH_NO_TOKEN');
  await setTokens(access, refresh || refreshToken);
  return { access, refresh, user };
}

function _jwtExpMs(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 : 0;
  } catch { return 0; }
}

export async function ensureFreshAccess() {
  if (!accessToken || !refreshToken) return;
  const exp = _jwtExpMs(accessToken);
  if (exp && exp - Date.now() > 30_000) return;
  try {
    if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
    await refreshing;
  } catch {
    await clearTokens();
  }
}

function addCacheBuster(url) {
  if (typeof url !== 'string') return url;
  if (url.includes('/static/banners/') || url.includes('/static/avatars/')) {
    if (!url.includes('cb=')) {
      return url + (url.includes('?') ? '&' : '?') + 'cb=2.6.9';
    }
  }
  return url;
}

function processData(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(processData);
  }
  const res = {};
  for (const k of Object.keys(obj)) {
    const val = obj[k];
    if (typeof val === 'string') {
      res[k] = addCacheBuster(val);
    } else if (typeof val === 'object') {
      res[k] = processData(val);
    } else {
      res[k] = val;
    }
  }
  return res;
}

api.interceptors.response.use(
  (r) => {
    if (r.data) {
      r.data = processData(r.data);
    }
    return r;
  },
  async (err) => {
    const cfg = err.config || {};
    if (err.response?.status === 401 && !cfg._retried && refreshToken) {
      cfg._retried = true;
      try {
        if (!refreshing) refreshing = doRefresh().finally(() => { refreshing = null; });
        await refreshing;
        cfg.headers = cfg.headers || {};
        cfg.headers.Authorization = `Bearer ${accessToken}`;
        return api.request(cfg);
      } catch (e) {
        await clearTokens();
        _onForcedLogout?.();
      }
    }
    return Promise.reject(err);
  }
);

export const API_BASE = BASE;
export const WS_URL = (import.meta.env.VITE_WS_URL || 'wss://api.example.com/ws');
