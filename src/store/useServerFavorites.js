

import { create } from 'zustand';
import { discoverServers } from '../lib/api/servers';
import { useUI } from './useUI';

const STORE_KEY = 'favoritedServers';
const POLL_MS   = 60_000;

function persist(ids) {
  try { window.electronAPI?.store?.set?.(STORE_KEY, ids); } catch {  }
}

export const useServerFavorites = create((set, get) => {
  let pollTimer = null;
  
  const lastActive = {};

  const pollFavorites = async () => {
    const { favorites } = get();
    if (favorites.length === 0) return;
    try {
      const data = await discoverServers('');
      if (!Array.isArray(data)) return;
      const now = Date.now();
      const THRESHOLD = 5 * 60 * 1000;
      for (const id of favorites) {
        const srv = data.find((s) => s.id === id);
        const activeNow = srv
          ? (() => {
              const t = srv.last_dialed_at
                ? new Date((srv.last_dialed_at.endsWith('Z') || srv.last_dialed_at.includes('+'))
                    ? srv.last_dialed_at : srv.last_dialed_at + 'Z').getTime()
                : null;
              return t != null && now - t < THRESHOLD;
            })()
          : false;
        const wasActive = lastActive[id] ?? false;
        if (activeNow && !wasActive) {
          
          const name = srv?.display_name || srv?.subdomain || 'Sunucu';
          useUI.getState().addToast({ type: 'info', message: `${name} çevrimiçi oldu!` });
          try {
            window.electronAPI?.notify?.show?.({
              title: 'Sunucu Çevrimiçi',
              body: `${name} çevrimiçi oldu!`,
            });
          } catch {  }
        }
        lastActive[id] = activeNow;
      }
    } catch {  }
  };

  const startPolling = () => {
    if (pollTimer) return;
    pollTimer = setInterval(pollFavorites, POLL_MS);
  };

  const stopPolling = () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  };

  return {
    favorites: [],   
    hydrated: false,

    hydrate: async () => {
      if (get().hydrated) return;
      try {
        const stored = await window.electronAPI?.store?.get?.(STORE_KEY);
        const ids = Array.isArray(stored) ? stored : [];
        set({ favorites: ids, hydrated: true });
        if (ids.length > 0) startPolling();
      } catch {
        set({ hydrated: true });
      }
    },

    isFavorite: (id) => get().favorites.includes(id),

    toggle: (id) => {
      const prev = get().favorites;
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      set({ favorites: next });
      persist(next);
      if (next.length > 0) startPolling();
      else stopPolling();
    },
  };
});
