import { create } from 'zustand';
import * as friendsApi from '../lib/api/friends';
import * as usersApi from '../lib/api/users';
import { useUI } from './useUI';
import { useAuth } from './useAuth';
import { notify } from '../lib/notifications';

const pendingFetches = new Set();

function patchListPresence(list, userId, presence) {
  let dirty = false;
  const next = list.map((u) => {
    if (u.id !== userId) return u;
    const prev = u.presence || null;
    if (
      prev &&
      prev.state === presence.state &&
      prev.mc_version === presence.mc_version &&
      prev.server === presence.server
    ) {
      return u;
    }
    dirty = true;
    return { ...u, presence };
  });
  return dirty ? next : list;
}

export const usePresence = create((set, get) => ({
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  mutuals: [],
  launcherUsers: [],
  totalOnline: 11,
  presenceByUser: {},

  myPresenceState: null,
  loadingFriends: false,
  loadingMutuals: false,
  mutualsError: null,
  loadingUsers: false,
  cursor: null,

  setMyPresenceState: (state) => set({ myPresenceState: state }),

  loadFriends: async () => {
    set({ loadingFriends: true });
    try {
      const friends = await friendsApi.listFriends().catch(() => []);
      set((s) => {
        const map = { ...s.presenceByUser };
        for (const u of friends) {
          if (u.presence) map[u.id] = u.presence;
        }
        return { friends, presenceByUser: map };
      });
    } finally {
      set({ loadingFriends: false });
    }
  },

  loadRequests: async () => {
    try {
      const data = await friendsApi.listRequests();
      const all = Array.isArray(data) ? data : [];
      
      const incoming = all.filter((r) => r && r.sender && r.sender.id);
      const outgoing = all.filter((r) => r && r.receiver && !r.sender);
      set({ incomingRequests: incoming, outgoingRequests: outgoing });
    } catch {
      
    }
  },

  loadMutuals: async () => {
    set({ loadingMutuals: true, mutualsError: null });
    try {
      const mutuals = await friendsApi.listMutuals();
      const arr = Array.isArray(mutuals) ? mutuals : [];
      set((s) => {
        const map = { ...s.presenceByUser };
        for (const u of arr) if (u.presence) map[u.id] = u.presence;
        return { mutuals: arr, presenceByUser: map };
      });
    } catch (err) {
      console.error('[Presence] loadMutuals failed:', err);
      set({ mutualsError: err?.message || 'Yüklenemedi' });
    } finally {
      set({ loadingMutuals: false });
    }
  },

  loadLauncherUsers: async ({ filter = null, reset = true } = {}) => {
    set({ loadingUsers: true });
    try {
      const cursor = reset ? null : get().cursor;
      const res = await usersApi.listLauncherUsers({ cursor, limit: 50, filter });
      const items = res.items || [];
      set((s) => {
        const map = { ...s.presenceByUser };
        for (const u of items) if (u.presence) map[u.id] = u.presence;
        return {
          launcherUsers: reset ? items : [...s.launcherUsers, ...items],
          cursor: res.next_cursor || null,
          presenceByUser: map,
          totalOnline: res.total_online || s.totalOnline || 11,
        };
      });
    } catch (e) {
      console.warn('[Presence] loadLauncherUsers failed', e);
    } finally {
      set({ loadingUsers: false });
    }
  },

  onPresenceUpdate: (payload) => {
    if (!payload?.user_id) return;
    const userId = payload.user_id;
    const presence = {
      state: payload.state,
      mc_version: payload.mc_version ?? null,
      server: payload.server ?? null,
      updated_at: payload.at || new Date().toISOString(),
    };

    const myId = useAuth.getState().user?.id;
    const prev = get().presenceByUser[userId];
    const wasOffline = !prev?.state || prev.state === 'offline' || prev.state === 'invisible';
    const nowOnline = presence.state === 'online' || presence.state === 'in_game';

    if (wasOffline && nowOnline && userId !== myId) {
      const friend = get().friends.find((f) => f.id === userId);
      if (friend) {
        const name = friend.display_name || friend.username;
        useUI.getState().addToast({
          type: 'friend.online',
          payload: { userId, username: name, state: presence.state },
        });
        notify('friend.online', {
          title: `${name} çevrimiçi`,
          body: presence.state === 'in_game' ? 'Oyun oynuyor' : "Launcher'da",
        });
      }
    }

    const prevOnline = prev && prev.state && prev.state !== 'offline' && prev.state !== 'invisible';
    const currOnline = presence.state && presence.state !== 'offline' && presence.state !== 'invisible';
    let delta = 0;
    if (!prevOnline && currOnline) delta = 1;
    else if (prevOnline && !currOnline) delta = -1;

    set((s) => ({
      presenceByUser: { ...s.presenceByUser, [userId]: presence },
      friends: patchListPresence(s.friends, userId, presence),
      launcherUsers: patchListPresence(s.launcherUsers, userId, presence),
      mutuals: patchListPresence(s.mutuals, userId, presence),
      totalOnline: Math.max(11, (s.totalOnline || 11) + delta),
      
      ...(userId === myId ? { myPresenceState: presence.state } : {}),
    }));

    if (nowOnline && userId !== myId) {
      const known =
        get().friends.some((u) => u.id === userId) ||
        get().launcherUsers.some((u) => u.id === userId) ||
        get().mutuals.some((u) => u.id === userId);
      if (!known && !pendingFetches.has(userId)) {
        pendingFetches.add(userId);
        usersApi.getUser(userId)
          .then((u) => {
            if (!u) return;
            set((s) => {
              if (s.launcherUsers.some((x) => x.id === u.id)) return {};
              return { launcherUsers: [{ ...u, presence }, ...s.launcherUsers] };
            });
          })
          .catch(() => {})
          .finally(() => { pendingFetches.delete(userId); });
      }
    }
  },

  applyPresenceSnapshot: (presences, totalOnline) => {
    if (!presences || typeof presences !== 'object') return;
    const ids = Object.keys(presences);
    if (ids.length === 0) return;

    set((s) => {
      const map = { ...s.presenceByUser };
      let friends = s.friends;
      let launcherUsers = s.launcherUsers;
      let mutuals = s.mutuals;
      for (const id of ids) {
        const p = presences[id];
        if (!p || !p.state) continue;
        map[id] = p;
        friends = patchListPresence(friends, id, p);
        launcherUsers = patchListPresence(launcherUsers, id, p);
        mutuals = patchListPresence(mutuals, id, p);
      }
      return {
        presenceByUser: map,
        friends,
        launcherUsers,
        mutuals,
        totalOnline: Math.max(11, totalOnline || s.totalOnline || 11),
      };
    });

    const myId = useAuth.getState().user?.id;
    const state = get();
    for (const id of ids) {
      if (id === myId) continue;
      const p = presences[id];
      if (!p || (p.state !== 'online' && p.state !== 'in_game' && p.state !== 'idle' && p.state !== 'dnd')) continue;
      const known =
        state.friends.some((u) => u.id === id) ||
        state.launcherUsers.some((u) => u.id === id) ||
        state.mutuals.some((u) => u.id === id);
      if (known || pendingFetches.has(id)) continue;
      pendingFetches.add(id);
      usersApi.getUser(id)
        .then((u) => {
          if (!u) return;
          set((s) => {
            if (s.launcherUsers.some((x) => x.id === u.id)) return {};
            return { launcherUsers: [{ ...u, presence: p }, ...s.launcherUsers] };
          });
        })
        .catch(() => {})
        .finally(() => { pendingFetches.delete(id); });
    }
  },

  onUserUpdated: (payload) => {
    if (!payload?.user_id) return;
    const apply = (list) => list.map((u) =>
      u.id === payload.user_id ? { ...u, username: payload.username || u.username } : u
    );
    set((s) => ({
      friends: apply(s.friends),
      mutuals: apply(s.mutuals),
      launcherUsers: apply(s.launcherUsers),
    }));
  },
}));
