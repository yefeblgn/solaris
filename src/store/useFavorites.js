

import { create } from 'zustand';

const STORE_KEY = 'favorites.mods';

let saveTimer = null;
function debouncedPersist(map) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      window.electronAPI?.store?.set?.(STORE_KEY, map);
    } catch {  }
  }, 200);
}

export const useFavorites = create((set, get) => ({
  items: {},
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    try {
      const stored = await window.electronAPI?.store?.get?.(STORE_KEY);
      const items = (stored && typeof stored === 'object' && !Array.isArray(stored)) ? stored : {};
      set({ items, hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  isFavorite: (projectId) => !!projectId && !!get().items[projectId],

  toggle: (project) => {
    if (!project?.project_id && !project?.id) return;
    const id = project.project_id || project.id;
    const cur = get().items;
    const next = { ...cur };
    if (next[id]) {
      delete next[id];
    } else {
      next[id] = {
        id,
        slug: project.slug || null,
        title: project.title || null,
        iconUrl: project.icon_url || project.iconUrl || null,
        author: project.author || null,
        addedAt: new Date().toISOString(),
      };
    }
    set({ items: next });
    debouncedPersist(next);
  },

  remove: (id) => {
    const cur = get().items;
    if (!cur[id]) return;
    const next = { ...cur };
    delete next[id];
    set({ items: next });
    debouncedPersist(next);
  },

  list: () => Object.values(get().items).sort((a, b) =>
    (b.addedAt || '').localeCompare(a.addedAt || '')
  ),
}));
