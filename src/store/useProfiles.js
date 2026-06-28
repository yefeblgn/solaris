import { create } from 'zustand';

export const useProfiles = create((set, get) => ({
  profiles: [],
  activeProfileId: 'default',
  contentByType: { mod: [], resourcepack: [], shader: [] },
  loadingContent: false,
  syncing: false,

  hydrate: async () => {
    try {
      const [profiles, activeId] = await Promise.all([
        window.electronAPI?.profiles?.list?.(),
        window.electronAPI?.profiles?.getActive?.(),
      ]);
      set({
        profiles: profiles || [],
        activeProfileId: activeId || 'default',
      });
    } catch {}
  },

  createProfile: async (name, opts = {}) => {
    const id = name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'profile';
    try {
      const result = await window.electronAPI?.profiles?.create?.({
        id,
        name,
        mcVersion: opts.mcVersion,
        loader: opts.loader,
        loaderVersion: opts.loaderVersion,
        iconDataUrl: opts.iconDataUrl || null,
      });
      if (result) await get().hydrate();
      return result;
    } catch { return null; }
  },

  deleteProfile: async (id) => {
    try {
      const result = await window.electronAPI?.profiles?.delete?.(id);
      if (result?.success) await get().hydrate();
      return result;
    } catch { return { success: false }; }
  },

  setActive: async (id) => {
    set({ syncing: true });
    try {
      const result = await window.electronAPI?.profiles?.setActive?.(id);
      if (result?.success) {
        set({ activeProfileId: id });
        await get().hydrate();
        try {
          const { useSolarisSettings } = await import('./useSolarisSettings');
          useSolarisSettings.getState().syncBetaAccess().catch(() => {});
        } catch {}
      }
      return result;
    } catch { return { success: false }; }
    finally { set({ syncing: false }); }
  },

  loadContent: async (type) => {
    const { activeProfileId } = get();
    set({ loadingContent: true });
    try {
      const items = await window.electronAPI?.profiles?.listContent?.(activeProfileId, type);
      set((s) => ({
        contentByType: { ...s.contentByType, [type]: items || [] },
      }));
    } catch {
      set((s) => ({ contentByType: { ...s.contentByType, [type]: [] } }));
    } finally {
      set({ loadingContent: false });
    }
  },

  removeContent: async (type, filename) => {
    const { activeProfileId } = get();
    try {
      await window.electronAPI?.profiles?.removeContent?.(activeProfileId, type, filename);
      await get().loadContent(type);
    } catch {}
  },
}));
