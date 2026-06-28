'use strict';

const { safeStorage } = require('electron');
const Store = require('electron-store');

const store = new Store({
  name: 'blgn-secure',
  defaults: {},
  clearInvalidConfig: true,
});

function isAvailable() {
  try { return safeStorage.isEncryptionAvailable(); }
  catch { return false; }
}

function set(key, value) {
  if (value == null) { store.delete(key); return; }
  const plain = typeof value === 'string' ? value : JSON.stringify(value);

  if (isAvailable()) {
    const encrypted = safeStorage.encryptString(plain).toString('base64');
    store.set(key, { v: 1, enc: 1, data: encrypted });
  } else {
    store.set(key, { v: 1, enc: 0, data: plain });
  }
}

function get(key) {
  const entry = store.get(key);
  if (!entry || typeof entry !== 'object') return null;
  if (entry.enc === 1 && isAvailable()) {
    try {
      const buf = Buffer.from(entry.data, 'base64');
      return safeStorage.decryptString(buf);
    } catch (err) {
      console.warn('[SecureStore] Decrypt failed for', key, err.message);
      return null;
    }
  }
  return entry.data ?? null;
}

function getJSON(key) {
  const raw = get(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function del(key) { store.delete(key); }

function clear() { store.clear(); }

module.exports = { set, get, getJSON, delete: del, clear, isAvailable };
