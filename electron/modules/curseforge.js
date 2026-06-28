'use strict';

const path = require('path');
const fs   = require('fs');
const { app } = require('electron');
const axios = require('axios');

const CF_API_BASE = 'https://api.curseforge.com/v1';
const CF_API_KEY  = 'YOUR_CURSEFORGE_API_KEY';

const MINECRAFT_GAME_ID = 432;
const CLASS_IDS = { mod: 6, resourcepack: 12, shader: 6552 };

const LOADER_TYPE = { fabric: 4, forge: 1, neoforge: 6, quilt: 5 };

const SORT_FIELD = {
  relevance: 2,   
  downloads: 6,   
  follows:   2,
  newest:    4,   
  updated:   3,   
};

const GAME_DIR = path.join(app.getPath('appData'), 'SolarisLauncher');
const CF_INDEX = 'curseforge-index.json';

const CF_DEP_REQUIRED = 3;

function getDirs() {
  try {
    const p = require('./profiles');
    const s = require('./store');
    return p.activeProfileDirs(s);
  } catch {
    return {
      mod:          path.join(GAME_DIR, 'mods'),
      resourcepack: path.join(GAME_DIR, 'resourcepacks'),
      shader:       path.join(GAME_DIR, 'shaderpacks'),
    };
  }
}

const DIRS = {
  get mod()          { return getDirs().mod; },
  get resourcepack() { return getDirs().resourcepack; },
  get shader()       { return getDirs().shader; },
};

function ensureDir(d) { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); }

function getActiveMcVersion() {
  try {
    const p = require('./profiles'), s = require('./store');
    const d = p.readProfileJson(p.getActiveProfile(s));
    return d?.mcVersion || '1.21.1';
  } catch { return '1.21.1'; }
}

function getActiveLoader() {
  try {
    const p = require('./profiles'), s = require('./store');
    const d = p.readProfileJson(p.getActiveProfile(s));
    return d?.loader || 'fabric';
  } catch { return 'fabric'; }
}

function http() {
  return axios.create({
    baseURL: CF_API_BASE,
    timeout: 25000,
    headers: { 'x-api-key': CF_API_KEY, Accept: 'application/json' },
  });
}

function indexPath(type, targetDir) {
  const dir = targetDir || DIRS[type];
  if (!dir) return null;
  ensureDir(dir);
  return path.join(dir, CF_INDEX);
}

function readIndex(type, targetDir) {
  const p = indexPath(type, targetDir);
  if (!p || !fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; }
}

function writeIndex(type, idx, targetDir) {
  const p = indexPath(type, targetDir);
  if (p) fs.writeFileSync(p, JSON.stringify(idx, null, 2), 'utf8');
}

function upsertIndex(type, filename, entry, targetDir) {
  const idx = readIndex(type, targetDir);
  idx[filename] = { ...entry, filename, installedAt: new Date().toISOString(), source: 'curseforge' };
  writeIndex(type, idx, targetDir);
}

function removeFromIndex(type, filename, targetDir) {
  const idx = readIndex(type, targetDir);
  delete idx[filename];
  writeIndex(type, idx, targetDir);
}

function cfProxyUrl(url) {
  if (!url) return null;
  return url.replace(/^https?:\/\//, 'cfproxy://');
}

const LOADER_ALIASES = { 'solaris-client': 'fabric' };

function normalizeLoader(l) {
  if (!l) return l;
  const lo = String(l).toLowerCase();
  return LOADER_ALIASES[lo] || lo;
}

function normalizeMod(mod) {
  return {
    project_id:    String(mod.id),
    slug:          mod.slug || String(mod.id),
    title:         mod.name,
    description:   mod.summary || '',
    author:        mod.authors?.[0]?.name || '',
    downloads:     mod.downloadCount || 0,
    icon_url:      cfProxyUrl(mod.logo?.thumbnailUrl || mod.logo?.url || null),
    date_modified: mod.dateModified || mod.dateReleased || null,
    categories:    (mod.categories || []).map(c => c.name || ''),
    game_versions: [],
    loaders:       [],
    source:        'curseforge',
  };
}

async function search({ type = 'mod', query = '', categories = [], offset = 0, limit = 20, sort = 'downloads', mcVersion, loader } = {}) {
  const classId = CLASS_IDS[type];
  if (!classId) throw new Error('Unknown type: ' + type);

  const resolvedVersion = mcVersion || getActiveMcVersion();
  const resolvedLoader  = normalizeLoader(loader  || getActiveLoader());

  const params = {
    gameId:      MINECRAFT_GAME_ID,
    classId,
    index:       offset,
    pageSize:    limit,
    sortField:   SORT_FIELD[sort] || 6,
    sortOrder:   'desc',
    gameVersion: resolvedVersion,
  };

  if (query) params.searchFilter = query;

  const loaderKey = resolvedLoader ? resolvedLoader.toLowerCase() : '';
  if (type === 'mod' && LOADER_TYPE[loaderKey]) {
    params.modLoaderType = LOADER_TYPE[loaderKey];
  }

  if (categories.length > 0) params.categoryId = Number(categories[0]);

  const res  = await http().get('/mods/search', { params });
  const data = res.data;

  return {
    hits:       (data.data || []).map(normalizeMod),
    total_hits: data.pagination?.totalCount || 0,
    offset:     data.pagination?.index || 0,
    limit:      data.pagination?.pageSize || limit,
  };
}

async function listCategories() {
  const res = await http().get('/categories', { params: { gameId: MINECRAFT_GAME_ID } });
  return res.data?.data || [];
}

async function getProject(modId) {
  const res = await http().get(`/mods/${modId}`);
  const raw = res.data?.data;
  if (!raw) throw new Error('Project not found');
  return normalizeMod(raw);
}

async function getProjectVersions(modId, type, mcVersion, loader) {
  const resolvedVersion = mcVersion || getActiveMcVersion();
  const resolvedLoader  = normalizeLoader(loader  || getActiveLoader());

  const params = { gameVersion: resolvedVersion, pageSize: 50, index: 0, sortOrder: 'desc' };

  const loaderKey = resolvedLoader ? resolvedLoader.toLowerCase() : '';
  if (type === 'mod' && LOADER_TYPE[loaderKey]) {
    params.modLoaderType = LOADER_TYPE[loaderKey];
  }

  const res   = await http().get(`/mods/${modId}/files`, { params });
  let files = res.data?.data || [];

  if (type === 'mod' && loaderKey) {
    files = files.filter(f => {
      const gvs = (f.gameVersions || []).map(v => v.toLowerCase());
      const hasAnyCfLoader = gvs.some(v => LOADER_TYPE[v] !== undefined);
      if (hasAnyCfLoader && !gvs.includes(loaderKey)) {
        return false;
      }
      return true;
    });
  }

  files = files.filter(f => f.releaseType === 1);

  return files.map(f => ({
    id:             String(f.id),
    version_number: f.displayName || f.fileName,
    downloads:      f.downloadCount || 0,
    date_published: f.fileDate,
    files: [{
      url:      f.downloadUrl,
      filename: f.fileName,
      size:     f.fileLength,
      primary:  true,
    }],
    game_versions: (f.gameVersions || []),
    loaders:       (f.gameVersions || []).filter(v => LOADER_TYPE[v.toLowerCase()] !== undefined),
    dependencies:  (f.dependencies || []).map(d => ({
      project_id:      String(d.modId),
      dependency_type: d.relationType === CF_DEP_REQUIRED ? 'required' : d.relationType === 2 ? 'optional' : 'other',
    })),
    cf_file_id: f.id,
  }));
}

async function downloadFile(url, dest, onProgress) {
  ensureDir(path.dirname(dest));
  const writer = fs.createWriteStream(dest);
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 120000,
    headers: { 'x-api-key': CF_API_KEY },
  });
  const total = parseInt(res.headers['content-length'] || '0', 10);
  let downloaded = 0;
  return new Promise((resolve, reject) => {
    res.data.on('data', chunk => {
      downloaded += chunk.length;
      if (onProgress && total > 0) onProgress(Math.round((downloaded / total) * 100));
    });
    res.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error', reject);
    res.data.on('error', reject);
  });
}

async function install({ type = 'mod', projectId, versionId, targetDir = null, targetProfileId = null }, onProgress) {
  let dir = targetDir;
  if (!dir && targetProfileId) {
    try {
      const p = require('./profiles');
      const sub = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' }[type] || 'mods';
      dir = path.join(p.profileDir(targetProfileId), sub);
    } catch {}
  }
  if (!dir) dir = DIRS[type];
  ensureDir(dir);

  onProgress?.({ step: 'fetch', message: 'Dosya bilgisi alınıyor…', percent: 0 });
  const res  = await http().get(`/mods/${projectId}/files/${versionId}`);
  const file = res.data?.data;
  if (!file) throw new Error('Dosya bulunamadı');

  const filename    = file.fileName;
  const downloadUrl = file.downloadUrl;
  if (!downloadUrl) throw new Error('Bu mod doğrudan indirilemeyor (CurseForge kısıtlaması).');

  const dest = path.join(dir, filename);
  onProgress?.({ step: 'download', message: `İndiriliyor: ${filename}`, percent: 0 });

  await downloadFile(downloadUrl, dest, pct => {
    onProgress?.({ step: 'download', message: `İndiriliyor: ${filename}`, percent: pct });
  });

  upsertIndex(type, filename, { projectId: String(projectId), versionId: String(versionId) }, dir);
  onProgress?.({ step: 'done', message: 'Tamamlandı', percent: 100 });
  return { filename, dest };
}

async function uninstall({ type = 'mod', filename, projectId = null, targetDir = null }) {
  const dir = targetDir || DIRS[type];
  const idx = readIndex(type, dir);

  let fname = filename;
  if (!fname && projectId) fname = Object.keys(idx).find(f => idx[f].projectId === String(projectId));
  if (!fname) throw new Error('Dosya bulunamadı');

  const full = path.join(dir, fname);
  if (fs.existsSync(full)) fs.unlinkSync(full);
  removeFromIndex(type, fname, dir);
  return { ok: true };
}

async function listInstalled(type, targetDir) {
  const dir = targetDir || DIRS[type];
  if (!dir || !fs.existsSync(dir)) return [];
  const idx = readIndex(type, dir);
  return Object.values(idx)
    .filter(e => e.source === 'curseforge')
    .map(e => ({ ...e, project_id: e.projectId }));
}

module.exports = { search, listCategories, getProject, getProjectVersions, install, uninstall, listInstalled };
