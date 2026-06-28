'use strict';

const path    = require('path');
const fs      = require('fs');
const { app } = require('electron');
const axios   = require('axios');

const GAME_DIR     = path.join(app.getPath('appData'), 'SolarisLauncher');
const PROFILES_DIR = path.join(GAME_DIR, 'profiles');

let _cancelled = false;

function getApiBase() {
  return (process.env.VITE_API_BASE || 'https://api.example.com/api/v1').replace(/\/+$/, '');
}

function profileDir(id) {
  return path.join(PROFILES_DIR, id);
}

function readJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

const TYPE_TO_DIR = {
  mod:          'mods',
  resourcepack: 'resourcepacks',
  shader:       'shaderpacks',
};

function collectProfileContent(profileId) {
  const items = [];
  let skippedCount = 0;

  for (const [type, subdir] of Object.entries(TYPE_TO_DIR)) {
    const dir = path.join(profileDir(profileId), subdir);
    if (!fs.existsSync(dir)) continue;

    const modrinthIdx = readJson(path.join(dir, 'modrinth-index.json')) || {};
    const cfIdx       = readJson(path.join(dir, 'curseforge-index.json')) || {};

    const handled = new Set();

    for (const [filename, entry] of Object.entries(modrinthIdx)) {

      if (!fs.existsSync(path.join(dir, filename))) continue;
      if (!entry?.projectId || !entry?.versionId) { skippedCount++; handled.add(filename); continue; }
      handled.add(filename);
      items.push({
        type,
        source:        'modrinth',
        projectId:     entry.projectId,
        versionId:     entry.versionId,
        versionNumber: entry.versionNumber || '',
        slug:          entry.slug || entry.projectId,
        title:         entry.title || filename.replace(/\.(jar|zip)$/i, ''),
        iconUrl:       entry.iconUrl || null,
        filename,
      });
    }

    for (const [filename, entry] of Object.entries(cfIdx)) {
      if (handled.has(filename)) continue;
      
      if (!fs.existsSync(path.join(dir, filename))) continue;
      if (!entry?.projectId || !entry?.fileId) { skippedCount++; handled.add(filename); continue; }
      handled.add(filename);
      items.push({
        type,
        source:        'curseforge',
        projectId:     String(entry.projectId),
        versionId:     String(entry.fileId),
        versionNumber: entry.versionNumber || entry.displayName || '',
        slug:          entry.slug || String(entry.projectId),
        title:         entry.title || entry.displayName || filename.replace(/\.(jar|zip)$/i, ''),
        iconUrl:       entry.iconUrl || null,
        filename,
      });
    }

    try {
      const extensions = new Set(['.jar', '.zip', '.rar']);
      for (const f of fs.readdirSync(dir)) {
        if (handled.has(f)) continue;
        if (f === 'modrinth-index.json' || f === 'curseforge-index.json' || f === '.etag-cache.json') continue;
        if (extensions.has(path.extname(f).toLowerCase())) skippedCount++;
      }
    } catch {}
  }

  return { items, skippedCount };
}

async function generateShareCode(profileId) {
  const secureStore = require('./secureStore');
  const accessToken = secureStore.get('auth.access');
  if (!accessToken) throw new Error('NOT_AUTHENTICATED');

  const profileData = readJson(path.join(profileDir(profileId), 'profile.json'));
  if (!profileData) throw new Error('PROFILE_NOT_FOUND');

  const { items, skippedCount } = collectProfileContent(profileId);

  if (items.length === 0 && skippedCount === 0) {
    throw new Error('PROFILE_EMPTY');
  }

  const apiBase = getApiBase();
  const res = await axios.post(
    `${apiBase}/profiles/share`,
    {
      profile_name:  profileData.name || profileId,
      mc_version:    profileData.mcVersion || '1.21.1',
      loader:        profileData.loader || 'fabric',
      content:       items,
      skipped_count: skippedCount,
    },
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 15000,
    },
  );

  return {
    shareCode:    res.data.share_code,
    totalCount:   res.data.total_count,
    skippedCount: res.data.skipped_count,
  };
}

async function previewShareCode(code) {
  const clean = (code || '').toUpperCase().replace(/-/g, '');
  const apiBase = getApiBase();
  try {
    const res = await axios.get(`${apiBase}/profiles/share/${encodeURIComponent(clean)}`, {
      timeout: 10000,
    });
    return { success: true, data: res.data };
  } catch (err) {
    if (err.response?.status === 404) return { success: false, error: 'not_found' };
    return { success: false, error: err.message || 'network_error' };
  }
}

async function executeImport(shareData, newProfileName, onProgress) {
  _cancelled = false;

  const profilesModule = require('./profiles');
  const modrinth       = require('./modrinth');
  const curseforge     = require('./curseforge');

  const safeSlug = (newProfileName || shareData.profile_name || 'import')
    .toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 28);
  const newId = `${safeSlug}_${Date.now()}`;

  const profile = profilesModule.createProfile(newId, newProfileName || shareData.profile_name, {
    mcVersion: shareData.mc_version,
    loader:    shareData.loader,
  });

  const items     = shareData.content || [];
  const total     = items.length;
  const completed = [];
  const failed    = [];

  for (let i = 0; i < items.length; i++) {
    if (_cancelled) {
      
      try { profilesModule.deleteProfile(profile.id, require('./store')); } catch {}
      onProgress({ phase: 'cancelled', current: i, total, completed, failed });
      return { success: false, cancelled: true, profileId: profile.id };
    }

    const item = items[i];
    const subdir = TYPE_TO_DIR[item.type] || 'mods';
    const targetDir = path.join(profileDir(profile.id), subdir);

    onProgress({
      phase:       'downloading',
      current:     i + 1,
      total,
      item:        { title: item.title, iconUrl: item.iconUrl, type: item.type, source: item.source },
      filePercent: 0,
      speed:       null,
      eta:         null,
      completed,
      failed,
    });

    try {
      const installFn = item.source === 'curseforge' ? curseforge.install : modrinth.install;
      await installFn(
        { type: item.type, projectId: item.projectId, versionId: item.versionId, targetDir },
        (p) => {
          if (_cancelled) return;
          onProgress({
            phase:       'downloading',
            current:     i + 1,
            total,
            item:        { title: item.title, iconUrl: item.iconUrl, type: item.type, source: item.source },
            filePercent: p.filePercent || 0,
            speed:       p.speed || null,
            eta:         p.eta || null,
            completed,
            failed,
          });
        },
      );
      completed.push({ title: item.title, type: item.type, iconUrl: item.iconUrl });
    } catch (err) {
      failed.push({ title: item.title, type: item.type, error: err.message });
    }
  }

  onProgress({ phase: 'done', current: total, total, completed, failed });
  return { success: true, profileId: profile.id, completed, failed };
}

function cancelImport() {
  _cancelled = true;
}

module.exports = {
  generateShareCode,
  previewShareCode,
  executeImport,
  cancelImport,
};
