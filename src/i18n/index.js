

import { create } from 'zustand';
import {
  LANGUAGES, LANG_META, SUPPORTED_CODES, FALLBACK_LANG, SOURCE_LANG,
  isSupported, isRTL, detectLanguage,
} from './config';
import { messages } from './locales';

export { LANGUAGES, LANG_META, SUPPORTED_CODES, isRTL } from './config';

const LS_KEY = 'solaris.lang';        
const STORE_KEY = 'uiLanguage';       

function resolvePath(obj, key) {
  if (!obj) return undefined;
  
  if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
  let cur = obj;
  for (const part of key.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function interpolate(str, vars) {
  if (!vars || typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (m, name) =>
    (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m));
}

export function translate(lang, key, vars) {
  let val = resolvePath(messages[lang], key);
  if (val == null && lang !== FALLBACK_LANG) val = resolvePath(messages[FALLBACK_LANG], key);
  if (val == null && lang !== SOURCE_LANG) val = resolvePath(messages[SOURCE_LANG], key);
  if (val == null) {
    if (import.meta?.env?.DEV) console.warn(`[i18n] missing key: ${key}`);
    return interpolate(key, vars);
  }
  return interpolate(val, vars);
}

function applyDocumentLang(lang) {
  if (typeof document === 'undefined') return;
  const el = document.documentElement;
  el.setAttribute('lang', lang);
  el.setAttribute('dir', isRTL(lang) ? 'rtl' : 'ltr');
}

function readInitialLang() {
  try {
    const stored = localStorage.getItem(LS_KEY);
    if (stored && isSupported(stored)) return stored;
  } catch {  }
  return detectLanguage();
}

export const useI18n = create((set, get) => ({
  lang: FALLBACK_LANG,

  auto: true,
  ready: false,

  setLang: (lang, { persist = true, manual = true } = {}) => {
    if (!isSupported(lang)) return;
    applyDocumentLang(lang);
    set({ lang, auto: manual ? false : get().auto });
    if (persist) {
      try { localStorage.setItem(LS_KEY, lang); } catch {}
      if (manual) { try { localStorage.setItem(LS_KEY + '.manual', '1'); } catch {} }
      window.electronAPI?.store?.set?.(STORE_KEY, { code: lang, manual })?.catch?.(() => {});
    }
    
    window.electronAPI?.system?.setLanguage?.(lang)?.catch?.(() => {});
  },

  resetAuto: async () => {
    try { localStorage.removeItem(LS_KEY + '.manual'); } catch {}
    window.electronAPI?.store?.delete?.(STORE_KEY)?.catch?.(() => {});
    let electronLocale = null;
    try { electronLocale = await window.electronAPI?.system?.getLocale?.(); } catch {}
    const detected = detectLanguage(electronLocale);
    set({ auto: true });
    get().setLang(detected, { persist: true, manual: false });
  },

  bootstrap: () => {
    const lang = readInitialLang();
    let manual = false;
    try { manual = localStorage.getItem(LS_KEY + '.manual') === '1'; } catch {}
    applyDocumentLang(lang);
    set({ lang, auto: !manual, ready: true });
    return lang;
  },

  reconcile: async () => {
    try {
      const stored = await window.electronAPI?.store?.get?.(STORE_KEY);
      if (stored?.code && isSupported(stored.code)) {
        if (stored.manual) {
          if (stored.code !== get().lang) get().setLang(stored.code, { persist: true, manual: true });
          else set({ auto: false });
          return;
        }
      }
      
      if (get().auto) {
        let electronLocale = null;
        try { electronLocale = await window.electronAPI?.system?.getLocale?.(); } catch {}
        const detected = detectLanguage(electronLocale);
        if (detected !== get().lang) get().setLang(detected, { persist: true, manual: false });
      }
    } catch {  }
  },
}));

export function useT() {
  const lang = useI18n((s) => s.lang);
  return (key, vars) => translate(lang, key, vars);
}

export function useLang() {
  return useI18n((s) => s.lang);
}

export function t(key, vars) {
  return translate(useI18n.getState().lang, key, vars);
}

export function setLanguage(lang) {
  useI18n.getState().setLang(lang);
}

export function getLanguage() {
  return useI18n.getState().lang;
}

export function initI18n() {
  const lang = useI18n.getState().bootstrap();
  
  useI18n.getState().reconcile();
  return lang;
}
