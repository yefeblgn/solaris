

import { create } from 'zustand';

const PROFILES_KEY = 'minecraft.profiles';
const RECENT_KEY   = 'minecraft.recentServers';
const NICK_KEY     = 'minecraft.nickname';

const MAX_RECENTS = 8;

const genId = () => `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

async function loadList(key) {
  try {
    const v = await window.electronAPI?.store?.get?.(key);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function persist(key, value) {
  try { window.electronAPI?.store?.set?.(key, value); } catch {  }
}

export const useGameProfiles = create((set, get) => ({
  profiles: [],
  recentServers: [],
  activeNickname: '',
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    const [profiles, recents, current] = await Promise.all([
      loadList(PROFILES_KEY),
      loadList(RECENT_KEY),
      window.electronAPI?.store?.get?.(NICK_KEY).catch(() => ''),
    ]);
    
    let next = profiles;
    if (current && !profiles.some((p) => p.nickname === current)) {
      next = [{ id: genId(), nickname: current, lastUsed: new Date().toISOString() }, ...profiles];
      persist(PROFILES_KEY, next);
    }
    set({
      profiles: next,
      recentServers: recents,
      activeNickname: current || '',
      hydrated: true,
    });
  },

  addProfile: (nickname) => {
    const trimmed = (nickname || '').trim();
    if (!trimmed) return;
    const exists = get().profiles.some((p) => p.nickname.toLowerCase() === trimmed.toLowerCase());
    if (exists) return;
    const next = [...get().profiles, { id: genId(), nickname: trimmed, lastUsed: null }];
    set({ profiles: next });
    persist(PROFILES_KEY, next);
  },

  removeProfile: (id) => {
    const target = get().profiles.find((p) => p.id === id);
    if (target?.isPremium) return; 
    const next = get().profiles.filter((p) => p.id !== id);
    set({ profiles: next });
    persist(PROFILES_KEY, next);
  },

  ensurePremiumProfile: (mcUsername, mcUuid) => {
    if (!mcUsername) return;
    const profiles = get().profiles;
    const existing = profiles.find((p) => p.isPremium);
    if (existing && existing.nickname === mcUsername) return;
    
    const without = profiles.filter((p) => !p.isPremium);
    const premiumProfile = {
      id: 'premium',
      nickname: mcUsername,
      lastUsed: new Date().toISOString(),
      isPremium: true,
      mcUuid: mcUuid || null,
    };
    const next = [premiumProfile, ...without];
    set({ profiles: next });
    persist(PROFILES_KEY, next);
  },

  setActiveNickname: async (nickname) => {
    const trimmed = (nickname || '').trim();
    if (!trimmed) return;
    set({ activeNickname: trimmed });
    try { await window.electronAPI?.store?.set?.(NICK_KEY, trimmed); } catch {  }
    
    const next = get().profiles.map((p) =>
      p.nickname === trimmed ? { ...p, lastUsed: new Date().toISOString() } : p
    );
    if (next.some((p) => p.nickname === trimmed)) {
      set({ profiles: next });
      persist(PROFILES_KEY, next);
    } else {
      get().addProfile(trimmed);
    }
  },

  pushRecentServer: ({ host, port = 25565 } = {}) => {
    if (!host) return;
    const now = new Date().toISOString();
    const without = get().recentServers.filter((s) => !(s.host === host && (s.port || 25565) === port));
    const next = [{ host, port, lastUsed: now }, ...without].slice(0, MAX_RECENTS);
    set({ recentServers: next });
    persist(RECENT_KEY, next);
  },

  clearRecents: () => {
    set({ recentServers: [] });
    persist(RECENT_KEY, []);
  },
}));
