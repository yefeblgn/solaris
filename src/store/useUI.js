import { create } from 'zustand';

export const useUI = create((set, get) => ({
  
  activeTab: 'home',
  setActiveTab: (tab) => set({ activeTab: tab }),

  personalizationTab: 'wardrobe',
  setPersonalizationTab: (tab) => set({ personalizationTab: tab }),

  settingsOpen: false,
  settingsInitialTab: 'game',
  openSettings: (opts = {}) => set({ settingsOpen: true, settingsInitialTab: opts.tab || 'game' }),
  closeSettings: () => set({ settingsOpen: false }),

  openPaneIds: [],
  minimizedPanes: new Set(),

  openChatPane: (peerId) => {
    const { openPaneIds, minimizedPanes } = get();
    if (openPaneIds.includes(peerId)) {
      const s = new Set(minimizedPanes);
      s.delete(peerId);
      set({ minimizedPanes: s });
      return;
    }
    const next = [...openPaneIds, peerId].slice(-3);
    set({ openPaneIds: next });
  },

  closeChatPane: (peerId) => {
    const { openPaneIds, minimizedPanes } = get();
    const s = new Set(minimizedPanes);
    s.delete(peerId);
    set({
      openPaneIds: openPaneIds.filter((id) => id !== peerId),
      minimizedPanes: s,
    });
  },

  minimizeChatPane: (peerId) => {
    const { minimizedPanes } = get();
    const s = new Set(minimizedPanes);
    s.add(peerId);
    set({ minimizedPanes: s });
  },

  unminimizeChatPane: (peerId) => {
    const { minimizedPanes } = get();
    const s = new Set(minimizedPanes);
    s.delete(peerId);
    set({ minimizedPanes: s });
  },

  openGroupPaneIds: [],
  minimizedGroupPanes: new Set(),

  openGroupPane: (groupId) => {
    const { openGroupPaneIds, minimizedGroupPanes } = get();
    if (openGroupPaneIds.includes(groupId)) {
      const s = new Set(minimizedGroupPanes);
      s.delete(groupId);
      set({ minimizedGroupPanes: s });
      return;
    }
    const next = [...openGroupPaneIds, groupId].slice(-3);
    set({ openGroupPaneIds: next });
  },

  closeGroupPane: (groupId) => {
    const { openGroupPaneIds, minimizedGroupPanes } = get();
    const s = new Set(minimizedGroupPanes);
    s.delete(groupId);
    set({
      openGroupPaneIds: openGroupPaneIds.filter((id) => id !== groupId),
      minimizedGroupPanes: s,
    });
  },

  minimizeGroupPane: (groupId) => {
    const { minimizedGroupPanes } = get();
    const s = new Set(minimizedGroupPanes);
    s.add(groupId);
    set({ minimizedGroupPanes: s });
  },

  unminimizeGroupPane: (groupId) => {
    const { minimizedGroupPanes } = get();
    const s = new Set(minimizedGroupPanes);
    s.delete(groupId);
    set({ minimizedGroupPanes: s });
  },

  profilePanelUserId: null,
  showProfile: (userId) => set({ profilePanelUserId: userId }),
  hideProfile: () => set({ profilePanelUserId: null }),

  selectedGameVersion: '1.21.1',
  setSelectedGameVersion: (v) => set({ selectedGameVersion: v }),

  toasts: [],
  addToast: (toast) =>
    set((s) => {
      const next = [...s.toasts, { id: `${Date.now()}-${Math.random()}`, ...toast }];
      return { toasts: next.slice(-3) };
    }),
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  confirmModal: null,
  openConfirm: (opts) => set({ confirmModal: opts }),
  closeConfirm: () => set({ confirmModal: null }),

  adminPanelOpen: false,
  openAdminPanel: () => set({ adminPanelOpen: true }),
  closeAdminPanel: () => set({ adminPanelOpen: false }),

  rpcDetails: {},
  setRpcDetails: (d) => set({ rpcDetails: d }),

  gameRunning: false,
  setGameRunning: (running) => set({ gameRunning: running }),

  socialCollapsed: false,
  setSocialCollapsed: (collapsed) => set({ socialCollapsed: collapsed }),
}));
