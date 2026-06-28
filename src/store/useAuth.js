import { create } from 'zustand';
import * as authApi from '../lib/api/auth';
import { api, setTokens, loadTokens, isAuthenticated, ensureFreshAccess } from '../lib/api/client';
import * as usersApi from '../lib/api/users';
import { useGameProfiles } from './useGameProfiles';
import * as modsApi from '../lib/api/mods';
import { useSolarisSettings } from './useSolarisSettings';

let _initPromise = null;

function _syncPremiumProfile(user) {
  if (user?.is_premium && user?.minecraft_username) {
    useGameProfiles.getState().ensurePremiumProfile(user.minecraft_username, user.minecraft_uuid);
  }
}

export const useAuth = create((set, get) => ({
  user: null,
  betaVersions: [],
  ready: false,
  error: null,

  init: async () => {

    if (_initPromise) return _initPromise;
    _initPromise = (async () => {
      await loadTokens();

      await ensureFreshAccess();
      if (!isAuthenticated()) {
        try {
          useSolarisSettings.getState().clearBetaAccess();
        } catch {}
        set({ ready: true });
        return;
      }
      try {
        const me = await usersApi.getMe();
        set({ user: me, ready: true });
        _syncPremiumProfile(me);
        try {
          const beta = await modsApi.verifyBetaAccess();
          set({ betaVersions: beta.versions || [] });
          
          useSolarisSettings.getState().syncBetaAccess().catch(() => {});
        } catch {}
      } catch (err) {
        set({ ready: true });
      }
    })().finally(() => { _initPromise = null; });
    return _initPromise;
  },

  fetchBetaAccess: async () => {
    if (!isAuthenticated()) return;
    try {
      const beta = await modsApi.verifyBetaAccess();
      set({ betaVersions: beta.versions || [] });
      useSolarisSettings.getState().syncBetaAccess().catch(() => {});
    } catch {}
  },

  setUser: (user) => set({ user }),

  exchange: async ({ code, redirectUri, codeVerifier, device }) => {
    const { user } = await authApi.exchangeDiscordCode({ code, redirectUri, codeVerifier, device });
    set({ user });
    await get().fetchBetaAccess();
    return user;
  },

  emailLogin: async ({ email, password }) => {
    const { user } = await authApi.emailLogin({ email, password });
    set({ user });
    await get().fetchBetaAccess();
    return user;
  },

  emailRegister: async ({ username, email, password }) => {
    const { user } = await authApi.emailRegister({ username, email, password });
    set({ user });
    await get().fetchBetaAccess();
    return user;
  },

  oauthExchange: async ({ provider, code, redirectUri, codeVerifier, device }) => {
    const { user } = await authApi.oauthExchange({ provider, code, redirectUri, codeVerifier, device });
    set({ user });
    _syncPremiumProfile(user);
    await get().fetchBetaAccess();
    return user;
  },

  refreshMe: async () => {
    try {
      const me = await usersApi.getMe();
      set({ user: me });
      _syncPremiumProfile(me);
      return me;
    } catch { return null; }
  },

  logout: async () => {
    const { user } = get();
    try {
      useSolarisSettings.getState().clearBetaAccess();
    } catch {}

    if (user?.isGuest) { set({ user: null }); return; }
    await authApi.logout();
    set({ user: null });
  },

  loginAsGuest: () => set({
    user: {
      id: 'guest',
      username: 'Misafir',
      display_name: 'Misafir',
      avatar_url: null,
      isGuest: true,
    },
    ready: true,
  }),

  devLogin: async (username) => {
    const res = await api.post('/auth/dev-login', null, { params: { username } });
    const { access, refresh, user } = res.data;
    await setTokens(access, refresh);
    set({ user, ready: true });
    await get().fetchBetaAccess();
    return user;
  },
}));
