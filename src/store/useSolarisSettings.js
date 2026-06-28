import { create } from 'zustand';

const STORAGE_KEY = 'solarisSettings';

const DEFAULTS = {
  
  petSoundVolume:      80,
  notifSoundVolume:    70,
  auraEffectVolume:    60,
  killSoundVolume:     70,
  particleEffectVolume: 60,
  spraySoundVolume:    80,

  callSoundEnabled:    true,
  messageSoundEnabled: true,
  notifSoundEnabled:   true,

  wavingCloaksEnabled: true,

  unlockedBetaVersions: [],
  
  betaKeys: [],
};

function persist(state) {
  const toSave = {
    petSoundVolume:       state.petSoundVolume,
    notifSoundVolume:     state.notifSoundVolume,
    auraEffectVolume:     state.auraEffectVolume,
    killSoundVolume:      state.killSoundVolume,
    particleEffectVolume: state.particleEffectVolume,
    spraySoundVolume:     state.spraySoundVolume,
    callSoundEnabled:     state.callSoundEnabled,
    messageSoundEnabled:  state.messageSoundEnabled,
    notifSoundEnabled:    state.notifSoundEnabled,
    wavingCloaksEnabled:  state.wavingCloaksEnabled,
    unlockedBetaVersions: state.unlockedBetaVersions,
    betaKeys:             state.betaKeys,
  };
  window.electronAPI?.store?.set?.(STORAGE_KEY, toSave)?.catch?.(() => {});
}

export const useSolarisSettings = create((set, get) => ({
  ...DEFAULTS,

  load: async () => {
    try {
      const stored = await window.electronAPI?.store?.get?.(STORAGE_KEY);
      if (stored && typeof stored === 'object') {
        set({
          ...DEFAULTS,
          ...stored,
          unlockedBetaVersions: Array.isArray(stored.unlockedBetaVersions) ? stored.unlockedBetaVersions : [],
          betaKeys: Array.isArray(stored.betaKeys) ? stored.betaKeys : [],
        });
      }
    } catch {}
  },

  setPetSoundVolume: (v) => {
    set({ petSoundVolume: v });
    persist({ ...get(), petSoundVolume: v });
  },
  setNotifSoundVolume: (v) => {
    set({ notifSoundVolume: v });
    persist({ ...get(), notifSoundVolume: v });
  },
  setAuraEffectVolume: (v) => {
    set({ auraEffectVolume: v });
    persist({ ...get(), auraEffectVolume: v });
  },
  setKillSoundVolume: (v) => {
    set({ killSoundVolume: v });
    persist({ ...get(), killSoundVolume: v });
  },
  setParticleEffectVolume: (v) => {
    set({ particleEffectVolume: v });
    persist({ ...get(), particleEffectVolume: v });
  },
  setSpraySoundVolume: (v) => {
    set({ spraySoundVolume: v });
    persist({ ...get(), spraySoundVolume: v });
  },

  setCallSoundEnabled: (v) => {
    set({ callSoundEnabled: v });
    persist({ ...get(), callSoundEnabled: v });
  },
  setMessageSoundEnabled: (v) => {
    set({ messageSoundEnabled: v });
    persist({ ...get(), messageSoundEnabled: v });
  },
  setNotifSoundEnabled: (v) => {
    set({ notifSoundEnabled: v });
    persist({ ...get(), notifSoundEnabled: v });
  },

  setWavingCloaksEnabled: (v) => {
    set({ wavingCloaksEnabled: v });
    persist({ ...get(), wavingCloaksEnabled: v });
  },

  addBetaKey: (key, versions) => {
    const state = get();
    const existing = state.betaKeys.find((k) => k.key === key);
    const newBetaKeys = existing
      ? state.betaKeys.map((k) => (k.key === key ? { ...k, versions } : k))
      : [...state.betaKeys, { key, versions, redeemedAt: new Date().toISOString() }];
    const newUnlocked = Array.from(new Set([...state.unlockedBetaVersions, ...versions]));
    const next = { ...state, betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked };
    set({ betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked });
    persist(next);
  },

  removeBetaKey: (key) => {
    const state = get();
    const newBetaKeys = state.betaKeys.filter((k) => k.key !== key);
    const newUnlocked = Array.from(new Set(newBetaKeys.flatMap((k) => k.versions)));
    const next = { ...state, betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked };
    set({ betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked });
    persist(next);
  },

  isVersionUnlocked: (mcVersion) => {
    return get().unlockedBetaVersions.includes(mcVersion);
  },

  syncBetaAccess: async () => {
    const startKeys = get().betaKeys;
    try {
      
      const { verifyBetaAccess } = await import('../lib/api/mods');
      const res = await verifyBetaAccess();

      if (get().betaKeys !== startKeys) {
        return;
      }

      if (!res || !res.allowed) {
        
        const next = { ...get(), betaKeys: [], unlockedBetaVersions: [] };
        set({ betaKeys: [], unlockedBetaVersions: [] });
        persist(next);
        return;
      }
      
      const serverVersions = Array.isArray(res.versions) ? res.versions : [];
      const state = get();
      const hasAllAccess = serverVersions.includes('all');

      const newBetaKeys = state.betaKeys
        .map((k) => ({
          ...k,
          versions: (k.versions || []).filter((v) => hasAllAccess || serverVersions.includes(v)),
        }))
        .filter((k) => k.versions.length > 0);

      const newUnlocked = hasAllAccess
        ? ['1.21.11']
        : Array.from(
            new Set(newBetaKeys.flatMap((k) => k.versions))
          ).filter((v) => serverVersions.includes(v));

      const next = { ...state, betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked };
      set({ betaKeys: newBetaKeys, unlockedBetaVersions: newUnlocked });
      persist(next);
    } catch {
      
    }
  },

  clearBetaAccess: () => {
    const state = get();
    const next = { ...state, betaKeys: [], unlockedBetaVersions: [] };
    set({ betaKeys: [], unlockedBetaVersions: [] });
    persist(next);
  },
}));

