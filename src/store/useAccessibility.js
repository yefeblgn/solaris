import { create } from 'zustand';

const DEFAULTS = {
  fontScale: 1.0,       
  boldText: false,
  colorblindMode: 'none', 
  highContrast: false,
};

export const useAccessibility = create((set, get) => ({
  ...DEFAULTS,

  load: async () => {
    try {
      const stored = await window.electronAPI?.store?.get?.('accessibility');
      if (stored && typeof stored === 'object') {
        set({ ...DEFAULTS, ...stored });
      }
    } catch {}
  },

  update: (patch) => {
    set(patch);
    const next = { ...get(), ...patch };
    window.electronAPI?.store?.set?.('accessibility', {
      fontScale: next.fontScale,
      boldText: next.boldText,
      colorblindMode: next.colorblindMode,
      highContrast: next.highContrast,
    })?.catch?.(() => {});
  },
}));

export function applyAccessibility({ fontScale, boldText, colorblindMode, highContrast }) {
  const html = document.documentElement;
  const body = document.body;

  const scale = (typeof fontScale === 'number' && fontScale > 0) ? fontScale : 1;
  body.style.zoom = scale === 1 ? '' : String(scale);
  html.style.setProperty('--font-scale', String(scale));

  body.classList.toggle('a11y-bold', !!boldText);
  body.classList.toggle('a11y-high-contrast', !!highContrast);

  body.classList.remove('a11y-protanopia', 'a11y-deuteranopia', 'a11y-tritanopia');
  if (colorblindMode && colorblindMode !== 'none') {
    body.classList.add(`a11y-${colorblindMode}`);
  }
}
