'use strict';

const path = require('path');
const fs   = require('fs');
const { app } = require('electron');

const GAME_DIR     = path.join(app.getPath('appData'), 'SolarisLauncher');
const PROFILES_DIR = path.join(GAME_DIR, 'profiles');
const ACTIVE_KEY   = 'profiles.active';

const CONTENT_TYPES = ['mods', 'resourcepacks', 'shaderpacks'];

const DEFAULT_MC_VERSION = '1.21.1';
const DEFAULT_LOADER     = 'fabric';

function resolveInstallLoader(profileLoader, _mcVersion) {
  if (profileLoader === 'solaris-client') return 'fabric';
  return profileLoader || DEFAULT_LOADER;
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function profileDir(id) {
  return path.join(PROFILES_DIR, id);
}

function isServerProfileId(id) {
  return typeof id === 'string' && id.startsWith('srv_');
}

function readProfileJson(id) {
  const jsonPath = path.join(profileDir(id), 'profile.json');
  try { return JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch { return null; }
}

function writeProfileJson(id, data) {
  ensureDir(profileDir(id));
  fs.writeFileSync(path.join(profileDir(id), 'profile.json'), JSON.stringify(data, null, 2), 'utf8');
}

function runMigration(store) {
  if (fs.existsSync(PROFILES_DIR)) return;
  ensureDir(PROFILES_DIR);

  const now = new Date().toISOString();
  ensureDir(profileDir('default'));
  writeProfileJson('default', {
    id: 'default',
    name: 'Default',
    mcVersion: DEFAULT_MC_VERSION,
    loader: DEFAULT_LOADER,
    loaderVersion: null,
    createdAt: now,
    lastUsed: now,
  });

  for (const type of CONTENT_TYPES) {
    const src = path.join(GAME_DIR, type);
    const dst = path.join(profileDir('default'), type);
    ensureDir(dst);
    if (fs.existsSync(src)) {
      for (const file of fs.readdirSync(src)) {
        try { fs.copyFileSync(path.join(src, file), path.join(dst, file)); } catch {}
      }
    }
  }

  store.set(ACTIVE_KEY, 'default');
}

function listProfiles() {
  if (!fs.existsSync(PROFILES_DIR)) return [];
  const entries = fs.readdirSync(PROFILES_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !isServerProfileId(e.name));
  return entries.map((e) => {
    const data = readProfileJson(e.name) || {};
    return {
      id: e.name,
      name: data.name || e.name,
      mcVersion: data.mcVersion || DEFAULT_MC_VERSION,
      loader: data.loader || DEFAULT_LOADER,
      loaderVersion: data.loaderVersion || null,
      iconDataUrl: data.iconDataUrl || null,
      createdAt: data.createdAt,
      lastUsed: data.lastUsed,
    };
  }).sort((a, b) => (a.id === 'default' ? -1 : b.id === 'default' ? 1 : 0));
}

function createProfile(id, name, opts = {}) {
  const safeId = (id || '').toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 32) || 'profile';
  const finalId = fs.existsSync(profileDir(safeId)) ? `${safeId}_${Date.now()}` : safeId;
  ensureDir(profileDir(finalId));
  for (const type of CONTENT_TYPES) ensureDir(path.join(profileDir(finalId), type));
  const now = new Date().toISOString();
  const data = {
    id: finalId,
    name: name || finalId,
    mcVersion: opts.mcVersion || DEFAULT_MC_VERSION,
    loader: opts.loader || DEFAULT_LOADER,
    loaderVersion: opts.loaderVersion || null,
    iconDataUrl: opts.iconDataUrl || null,
    createdAt: now,
    lastUsed: now,
  };
  writeProfileJson(finalId, data);
  return data;
}

function deleteProfile(id, store) {
  if (id === 'default') return { success: false, error: 'Cannot delete default profile' };
  const dir = profileDir(id);
  if (!fs.existsSync(dir)) return { success: false, error: 'Profile not found' };
  fs.rmSync(dir, { recursive: true, force: true });
  if (store.get(ACTIVE_KEY) === id) {
    store.set(ACTIVE_KEY, 'default');
    syncProfileToGameDir('default');
  }
  return { success: true };
}

function getActiveProfile(store) {
  const id = store.get(ACTIVE_KEY) || 'default';
  if (!fs.existsSync(profileDir(id))) {
    store.set(ACTIVE_KEY, 'default');
    return 'default';
  }
  return id;
}

function setActiveProfile(id, store) {
  if (!fs.existsSync(profileDir(id))) return { success: false, error: 'Profile not found' };
  store.set(ACTIVE_KEY, id);
  const now = new Date().toISOString();
  const data = readProfileJson(id) || {};
  writeProfileJson(id, { ...data, lastUsed: now });
  syncProfileToGameDir(id);
  return { success: true };
}

function emptyDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir)) {
    const fp = path.join(dir, file);
    try {
      const stat = fs.statSync(fp);
      if (stat.isFile()) fs.unlinkSync(fp);
    } catch {}
  }
}

const HIDDEN_FILES = new Set(['modrinth-index.json', 'curseforge-index.json', '.etag-cache.json']);

function copyDirContents(src, dst) {
  if (!fs.existsSync(src)) return;
  ensureDir(dst);
  for (const file of fs.readdirSync(src)) {
    if (HIDDEN_FILES.has(file) || file.startsWith('.')) continue;
    try { fs.copyFileSync(path.join(src, file), path.join(dst, file)); } catch (e) {
      console.warn('[profiles] copy failed', file, e.message);
    }
  }
}

function syncProfileToGameDir(profileId) {
  const srcBase = profileDir(profileId);
  for (const type of CONTENT_TYPES) {
    const dst = path.join(GAME_DIR, type);
    emptyDir(dst);
    copyDirContents(path.join(srcBase, type), dst);
  }
}

function syncForServerLaunch(serverProfileId, activeProfileId) {
  
  const modsDst = path.join(GAME_DIR, 'mods');
  emptyDir(modsDst);
  copyDirContents(path.join(profileDir(activeProfileId), 'mods'), modsDst);
  copyDirContents(path.join(profileDir(serverProfileId), 'mods'), modsDst);

  for (const type of ['resourcepacks', 'shaderpacks']) {
    const dst = path.join(GAME_DIR, type);
    emptyDir(dst);
    copyDirContents(path.join(profileDir(activeProfileId), type), dst);
  }
}

function syncGameDirToProfile(profileId) {
  for (const type of CONTENT_TYPES) {
    const src = path.join(GAME_DIR, type);
    const dst = path.join(profileDir(profileId), type);
    ensureDir(dst);
    if (!fs.existsSync(src)) continue;
    for (const file of fs.readdirSync(src)) {
      try { fs.copyFileSync(path.join(src, file), path.join(dst, file)); } catch {}
    }
  }
}

const TYPE_TO_DIR = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
function resolveTypeDir(type) { return TYPE_TO_DIR[type] || (CONTENT_TYPES.includes(type) ? type : null); }

function readProfileIndex(profileId, dirName) {
  const idxPath = path.join(profileDir(profileId), dirName, 'modrinth-index.json');
  if (!fs.existsSync(idxPath)) return {};
  try {
    const raw = fs.readFileSync(idxPath, 'utf8');
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch { return {}; }
}

function listProfileContent(profileId, type) {
  const dirName = resolveTypeDir(type);
  if (!dirName) return [];
  const dir = path.join(profileDir(profileId), dirName);
  if (!fs.existsSync(dir)) return [];
  const idx = readProfileIndex(profileId, dirName);
  return fs.readdirSync(dir)
    .filter((filename) => !HIDDEN_FILES.has(filename) && !filename.startsWith('.'))
    .map((filename) => {
      const fp = path.join(dir, filename);
      let size = 0;
      try { size = fs.statSync(fp).size; } catch {}
      const meta = idx[filename] || {};
      return {
        filename,
        size,
        title: meta.title || null,
        iconUrl: meta.iconUrl || null,
        versionNumber: meta.versionNumber || null,
        projectId: meta.projectId || null,
        slug: meta.slug || null,
      };
    });
}

function pruneProfileIndexEntry(profileId, dirName, filename) {
  for (const indexName of ['modrinth-index.json', 'curseforge-index.json']) {
    const idxPath = path.join(profileDir(profileId), dirName, indexName);
    if (!fs.existsSync(idxPath)) continue;
    try {
      const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
      if (idx && typeof idx === 'object' && filename in idx) {
        delete idx[filename];
        const tmp = idxPath + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(idx, null, 2), 'utf8');
        fs.renameSync(tmp, idxPath);
      }
    } catch (e) {
      console.warn('[profiles] failed pruning index entry', indexName, filename, e.message);
    }
  }
}

function removeProfileContent(profileId, type, filename) {
  const dirName = resolveTypeDir(type);
  if (!dirName) return { success: false };
  const safe = path.basename(filename || '');
  if (!safe) return { success: false, error: 'INVALID_FILENAME' };
  const fp = path.join(profileDir(profileId), dirName, safe);
  try {
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  } catch (e) {
    return { success: false, error: e.message };
  }

  pruneProfileIndexEntry(profileId, dirName, safe);
  return { success: true };
}

const ENGINE_TO_LOADER = {
  fabric: 'fabric',
  forge:  'forge',
  quilt:  'quilt',
  vanilla: 'vanilla',
  paper:  'vanilla',
  spigot: 'vanilla',
  bukkit: 'vanilla',
};

async function ensureServerProfile(serverProfileId, requiredMods, serverInfo, store) {
  if (!isServerProfileId(serverProfileId)) {
    return { success: false, error: 'Not a server profile id' };
  }
  ensureDir(profileDir(serverProfileId));
  for (const type of CONTENT_TYPES) ensureDir(path.join(profileDir(serverProfileId), type));

  const activeId = getActiveProfile(store);
  const activeData = readProfileJson(activeId) || {};
  const existing = readProfileJson(serverProfileId) || {};
  const now = new Date().toISOString();

  const engineLoader = serverInfo?.engine ? (ENGINE_TO_LOADER[serverInfo.engine] || 'fabric') : null;
  const resolvedMcVersion = serverInfo?.mcVersion || existing.mcVersion || activeData.mcVersion || DEFAULT_MC_VERSION;
  const resolvedLoader    = engineLoader || existing.loader || activeData.loader || DEFAULT_LOADER;

  writeProfileJson(serverProfileId, {
    id: serverProfileId,
    name: serverProfileId,
    hidden: true,
    mcVersion: resolvedMcVersion,
    loader: resolvedLoader,
    loaderVersion: existing.loaderVersion || activeData.loaderVersion || null,
    requiredMods: requiredMods || [],
    createdAt: existing.createdAt || now,
    lastUsed: now,
  });

  const modrinth = require('./modrinth');
  const targetDir = path.join(profileDir(serverProfileId), 'mods');
  ensureDir(targetDir);

  const idxPath = path.join(targetDir, 'modrinth-index.json');
  let serverIdx = {};
  try {
    if (fs.existsSync(idxPath)) serverIdx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
  } catch {}

  const results = [];
  for (const modEntry of (requiredMods || [])) {
    
    const isObj = modEntry && typeof modEntry === 'object';
    const slug = isObj ? (modEntry.slug || modEntry.projectId || '') : String(modEntry);
    const projectId = isObj ? (modEntry.projectId || modEntry.slug || '') : String(modEntry);
    const hintTitle = isObj ? modEntry.title : null;
    const hintIconUrl = isObj ? modEntry.iconUrl : null;

    const cached = Object.values(serverIdx).find((e) => e.slug === slug || e.projectId === projectId);
    if (cached && fs.existsSync(path.join(targetDir, cached.filename))) {
      results.push({ slug, success: true, alreadyInstalled: true, filename: cached.filename });
      continue;
    }

    try {
      const res = await modrinth.install({ type: 'mod', projectId: projectId || slug, targetDir, mcVersion: resolvedMcVersion, loader: resolvedLoader });
      if (res.success && res.filename) {
        serverIdx[res.filename] = {
          filename: res.filename,
          slug: res.slug || slug,
          projectId: res.projectId || projectId,
          versionId: res.versionId || null,
          title: res.title || hintTitle || null,
          iconUrl: res.iconUrl || hintIconUrl || null,
          installedAt: new Date().toISOString(),
        };
        try { fs.writeFileSync(idxPath, JSON.stringify(serverIdx, null, 2), 'utf8'); } catch {}
      }
      results.push({ slug, ...res });
    } catch (err) {
      results.push({ slug, success: false, error: err.message });
    }
  }
  return { success: true, profileId: serverProfileId, results };
}

function activeProfileDirs(store) {
  const id = getActiveProfile(store);
  const base = profileDir(id);
  return {
    mod:          path.join(base, 'mods'),
    resourcepack: path.join(base, 'resourcepacks'),
    shader:       path.join(base, 'shaderpacks'),
  };
}

function openProfileFolder(id) {
  const { shell } = require('electron');
  const dir = profileDir(id);
  ensureDir(dir);
  return shell.openPath(dir);
}

function addContentFile(profileId, type, srcPath) {
  const dirName = resolveTypeDir(type);
  if (!dirName) return { success: false, error: 'Unknown type' };
  const dst = path.join(profileDir(profileId), dirName);
  ensureDir(dst);
  const filename = path.basename(srcPath);
  const dstPath = path.join(dst, filename);
  try {
    fs.copyFileSync(srcPath, dstPath);
    return { success: true, filename };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

module.exports = {
  PROFILES_DIR,
  ACTIVE_KEY,
  DEFAULT_MC_VERSION,
  DEFAULT_LOADER,
  resolveInstallLoader,
  runMigration,
  listProfiles,
  createProfile,
  deleteProfile,
  getActiveProfile,
  setActiveProfile,
  syncProfileToGameDir,
  syncForServerLaunch,
  syncGameDirToProfile,
  listProfileContent,
  removeProfileContent,
  activeProfileDirs,
  ensureServerProfile,
  openProfileFolder,
  addContentFile,
  readProfileJson,
  profileDir,
  isServerProfileId,
};
