'use strict';

const path = require('path');
const fs = require('fs');
const { app } = require('electron');

const GAME_DIR = path.join(app.getPath('appData'), 'SolarisLauncher');
const OPTIONS_FILE = path.join(GAME_DIR, 'options.txt');

function parseValue(raw) {
  if (raw == null) return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+$/.test(raw)) return parseInt(raw, 10);
  if (/^-?\d+\.\d+$/.test(raw)) return parseFloat(raw);
  return raw;
}

function serializeValue(v) {
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : v.toFixed(1).replace(/\.0$/, '.0');
  }
  return String(v ?? '');
}

function read() {
  if (!fs.existsSync(OPTIONS_FILE)) {
    return { exists: false, options: {}, raw: '' };
  }
  const raw = fs.readFileSync(OPTIONS_FILE, 'utf8');
  const options = {};
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    if (!line || !line.includes(':')) continue;
    const idx = line.indexOf(':');
    const key = line.slice(0, idx);
    const val = line.slice(idx + 1);
    options[key] = parseValue(val);
  }
  return { exists: true, options, raw };
}

function write(updates) {
  if (!fs.existsSync(OPTIONS_FILE)) {
    return { success: false, error: 'OPTIONS_FILE_MISSING' };
  }
  const raw = fs.readFileSync(OPTIONS_FILE, 'utf8');
  const lineEnd = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const seen = new Set();
  const out = [];

  for (const line of lines) {
    if (!line || !line.includes(':')) { out.push(line); continue; }
    const idx = line.indexOf(':');
    const key = line.slice(0, idx);
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      out.push(`${key}:${serializeValue(updates[key])}`);
      seen.add(key);
    } else {
      out.push(line);
    }
  }
  for (const [k, v] of Object.entries(updates)) {
    if (!seen.has(k)) out.push(`${k}:${serializeValue(v)}`);
  }

  const backup = OPTIONS_FILE + '.bak';
  try { fs.copyFileSync(OPTIONS_FILE, backup); } catch {}
  fs.writeFileSync(OPTIONS_FILE, out.join(lineEnd), 'utf8');
  return { success: true };
}

function exists() {
  return fs.existsSync(OPTIONS_FILE);
}

module.exports = { read, write, exists, OPTIONS_FILE };
