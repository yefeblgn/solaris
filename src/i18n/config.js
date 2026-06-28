

export const LANGUAGES = [
  { code: 'tr', native: 'Türkçe',       english: 'Turkish',       flag: '🇹🇷', dir: 'ltr' },
  { code: 'en', native: 'English',      english: 'English',       flag: '🇬🇧', dir: 'ltr' },
  { code: 'de', native: 'Deutsch',      english: 'German',        flag: '🇩🇪', dir: 'ltr' },
  { code: 'ru', native: 'Русский',      english: 'Russian',       flag: '🇷🇺', dir: 'ltr' },
  { code: 'ja', native: '日本語',        english: 'Japanese',      flag: '🇯🇵', dir: 'ltr' },
  { code: 'zh', native: '中文',          english: 'Chinese',       flag: '🇨🇳', dir: 'ltr' },
  { code: 'ar', native: 'العربية',      english: 'Arabic',        flag: '🇸🇦', dir: 'rtl' },
  { code: 'az', native: 'Azərbaycan',   english: 'Azerbaijani',   flag: '🇦🇿', dir: 'ltr' },
];

export const SUPPORTED_CODES = LANGUAGES.map((l) => l.code);

export const SOURCE_LANG = 'tr';
export const FALLBACK_LANG = 'en';

export const RTL_LANGS = new Set(LANGUAGES.filter((l) => l.dir === 'rtl').map((l) => l.code));

export const LANG_META = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

export function isRTL(code) {
  return RTL_LANGS.has(code);
}

export function isSupported(code) {
  return SUPPORTED_CODES.includes(code);
}

export function normalizeLocale(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const lower = raw.toLowerCase().replace(/_/g, '-');
  const base = lower.split('-')[0];
  
  if (isSupported(base)) return base;
  
  if (base === 'zh') return 'zh';
  if (base === 'iw') return null; 
  return null;
}

export function detectLanguage(electronLocale) {
  const candidates = [];
  if (electronLocale) candidates.push(electronLocale);
  if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
    if (navigator.language) candidates.push(navigator.language);
  }
  for (const c of candidates) {
    const norm = normalizeLocale(c);
    if (norm) return norm;
  }
  return FALLBACK_LANG;
}
