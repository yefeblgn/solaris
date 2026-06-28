'use strict';

const STRINGS = require('./i18n.strings');

const SUPPORTED = ['tr', 'en', 'de', 'ru', 'ja', 'zh', 'ar', 'az'];
const FALLBACK = 'en';

let current = 'tr';
const listeners = new Set();

function normalize(code) {
  if (!code || typeof code !== 'string') return null;
  const base = code.toLowerCase().replace(/_/g, '-').split('-')[0];
  return SUPPORTED.includes(base) ? base : null;
}

function detect() {
  try {
    const { app } = require('electron');
    return normalize(app.getLocale()) || FALLBACK;
  } catch {
    return FALLBACK;
  }
}

function initFrom(stored) {
  const fromStore = stored && normalize(stored.code);
  current = fromStore || detect();
  return current;
}

function setLanguage(code) {
  const n = normalize(code);
  if (!n || n === current) return current;
  current = n;
  for (const cb of listeners) { try { cb(current); } catch {} }
  return current;
}

function getLanguage() {
  return current;
}

function onChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function resolve(lang, key) {
  const cat = STRINGS[lang];
  if (!cat) return undefined;
  return Object.prototype.hasOwnProperty.call(cat, key) ? cat[key] : undefined;
}

function t(key, vars) {
  let val = resolve(current, key);
  if (val == null) val = resolve(FALLBACK, key);
  if (val == null) val = key;
  if (vars && typeof val === 'string') {
    val = val.replace(/\{(\w+)\}/g, (m, name) =>
      (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m));
  }
  return val;
}

module.exports = { t, setLanguage, getLanguage, onChange, initFrom, detect, SUPPORTED };
