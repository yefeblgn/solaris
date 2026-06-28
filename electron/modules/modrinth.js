'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { app } = require('electron');
const axios = require('axios');

const API_BASE = 'https://api.modrinth.com/v2';
const USER_AGENT = 'SolarisLauncher/2.0 (+https://example.com)';

const API_KEY = 'YOUR_MODRINTH_API_KEY';

const VERSION_TYPE_RANK = { release: 0, beta: 1, alpha: 2 };

const DEFAULT_MC_VERSION = '1.21.1';
const DEFAULT_LOADER     = 'fabric';

function getActiveMcVersion() {
  try {
    const profilesModule = require('./profiles');
    const store = require('./store');
    const id = profilesModule.getActiveProfile(store);
    const data = profilesModule.readProfileJson(id);
    return (data && data.mcVersion) ? data.mcVersion : DEFAULT_MC_VERSION;
  } catch {
    return DEFAULT_MC_VERSION;
  }
}

function getActiveLoader() {
  try {
    const profilesModule = require('./profiles');
    const store = require('./store');
    const id = profilesModule.getActiveProfile(store);
    const data = profilesModule.readProfileJson(id);
    return (data && data.loader) ? data.loader : DEFAULT_LOADER;
  } catch {
    return DEFAULT_LOADER;
  }
}

const GAME_DIR = path.join(app.getPath('appData'), 'SolarisLauncher');

function getDirs() {
  try {
    const profilesModule = require('./profiles');
    const store = require('./store');
    return profilesModule.activeProfileDirs(store);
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

const INDEX_FILENAME = 'modrinth-index.json';

const PROJECT_TYPE_MAP = {
  mod:          'mod',
  resourcepack: 'resourcepack',
  shader:       'shader',
  plugin:       'plugin',
};

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function http() {
  return axios.create({
    baseURL: API_BASE,
    timeout: 25000,
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
      ...(API_KEY ? { Authorization: API_KEY } : {}),
    },
  });
}

async function hashFile(filePath, algo) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(algo);
    const s = fs.createReadStream(filePath);
    s.on('data', (d) => hash.update(d));
    s.on('end',  () => resolve(hash.digest('hex')));
    s.on('error', reject);
  });
}

const sha512File = (p) => hashFile(p, 'sha512');
const sha1File   = (p) => hashFile(p, 'sha1');

const LOADER_ALIASES = { 'solaris-client': 'fabric' };

function normalizeLoader(l) {
  if (!l) return l;
  const lo = String(l).toLowerCase();
  return LOADER_ALIASES[lo] || lo;
}

function loadersFor(type, loader) {
  if (type === 'mod' || type === 'plugin') {
    const l = normalizeLoader(loader || getActiveLoader());
    return l ? [l] : [DEFAULT_LOADER];
  }
  if (type === 'resourcepack') return ['minecraft'];
  if (type === 'shader') return ['iris', 'optifine', 'vanilla'];
  return [];
}

function indexPath(type) {
  const dir = DIRS[type];
  if (!dir) return null;
  ensureDir(dir);
  return path.join(dir, INDEX_FILENAME);
}

function readIndex(type) {
  const p = indexPath(type);
  if (!p || !fs.existsSync(p)) return {};
  try {
    const raw = fs.readFileSync(p, 'utf8');
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (err) {
    console.warn('[Modrinth] failed reading index, resetting:', err.message);
    return {};
  }
}

function writeIndex(type, idx) {
  const p = indexPath(type);
  if (!p) return;
  try {
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(idx, null, 2), 'utf8');
    fs.renameSync(tmp, p);
  } catch (err) {
    console.warn('[Modrinth] failed writing index:', err.message);
  }
}

function setIndexEntry(type, filename, entry) {
  const idx = readIndex(type);
  idx[filename] = { ...entry, filename, installedAt: new Date().toISOString() };
  writeIndex(type, idx);
}

function removeIndexEntry(type, filename) {
  const idx = readIndex(type);
  if (filename in idx) {
    delete idx[filename];
    writeIndex(type, idx);
  }
}

async function search({ type = 'mod', query = '', categories = [], offset = 0, limit = 24, sort = 'relevance', mcVersion, loader } = {}) {
  const projectType = PROJECT_TYPE_MAP[type] || 'mod';
  const resolvedVersion = mcVersion || getActiveMcVersion();
  const resolvedLoader  = loader  || getActiveLoader();
  const facets = [
    [`project_type:${projectType}`],
    [`versions:${resolvedVersion}`],
  ];
  const loaders = loadersFor(type, resolvedLoader);
  if (loaders.length) facets.push(loaders.map((l) => `categories:${l}`));
  if (Array.isArray(categories) && categories.length) {
    facets.push(categories.map((c) => `categories:${c}`));
  }

  const params = {
    query: query || '',
    facets: JSON.stringify(facets),
    offset, limit,
    index: sort,
  };

  const res = await http().get('/search', { params });
  return res.data;
}

async function listCategories() {
  const res = await http().get('/tag/category');
  return res.data;
}

async function getProject(idOrSlug) {
  const res = await http().get(`/project/${encodeURIComponent(idOrSlug)}`);
  return res.data;
}

function sortVersions(versions) {
  return versions.slice().sort((a, b) => {
    const ra = VERSION_TYPE_RANK[a.version_type] ?? 3;
    const rb = VERSION_TYPE_RANK[b.version_type] ?? 3;
    if (ra !== rb) return ra - rb;
    return new Date(b.date_published || 0) - new Date(a.date_published || 0);
  });
}

async function getProjectVersions(idOrSlug, type, mcVersion, loader) {
  const resolvedVersion = mcVersion || getActiveMcVersion();
  const resolvedLoader  = loader  || getActiveLoader();
  const loaderList   = loadersFor(type, resolvedLoader);
  const loaders      = JSON.stringify(loaderList);
  const gameVersions = JSON.stringify([resolvedVersion]);
  const res = await http().get(`/project/${encodeURIComponent(idOrSlug)}/version`, {
    params: { loaders, game_versions: gameVersions },
  });
  let data = Array.isArray(res.data) ? res.data : [];

  if ((type === 'mod' || type === 'plugin') && loaderList.length) {
    const want = new Set(loaderList.map((l) => l.toLowerCase()));
    data = data.filter((v) => (v.loaders || []).some((l) => want.has(l.toLowerCase())));
  }

  const sorted = sortVersions(data);

  return sorted.filter((v) => v.version_type === 'release');
}

async function fingerprintInstalled(type) {
  const dir = DIRS[type];
  if (!dir || !fs.existsSync(dir)) return [];
  const exts = type === 'resourcepack' || type === 'shader' ? ['.zip', '.jar'] : ['.jar'];
  const entries = fs.readdirSync(dir).filter((f) => exts.some((e) => f.toLowerCase().endsWith(e)));
  const out = [];
  for (const f of entries) {
    const full = path.join(dir, f);
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile()) continue;
      const sha1 = await sha1File(full);
      out.push({ filename: f, path: full, size: stat.size, sha1 });
    } catch (err) {
      console.warn('[Modrinth] hash failed for', f, err.message);
    }
  }
  return out;
}

async function lookupByHashes(sha1List) {
  if (!sha1List.length) return {};
  try {
    const res = await http().post('/version_files', {
      hashes: sha1List,
      algorithm: 'sha1',
    });
    return res.data || {};
  } catch (err) {
    console.warn('[Modrinth] hash lookup failed:', err.message);
    return {};
  }
}

async function listInstalled(type) {
  const fps = await fingerprintInstalled(type);
  if (!fps.length) return [];

  const idx = readIndex(type);

  const unknownHashes = [];
  for (const f of fps) {
    if (!idx[f.filename]) unknownHashes.push(f.sha1);
  }

  let lookup = {};
  if (unknownHashes.length) {
    lookup = await lookupByHashes(unknownHashes);
  }

  const projectIds = [
    ...new Set(Object.values(lookup).map((v) => v.project_id).filter(Boolean)),
  ];
  let projects = {};
  if (projectIds.length) {
    try {
      const res = await http().get('/projects', { params: { ids: JSON.stringify(projectIds) } });
      for (const p of res.data) projects[p.id] = p;
    } catch (err) {
      console.warn('[Modrinth] project lookup failed:', err.message);
    }
  }

  let indexDirty = false;
  for (const f of fps) {
    if (idx[f.filename]) continue;
    const v = lookup[f.sha1];
    if (!v) continue;
    const project = projects[v.project_id] || null;
    idx[f.filename] = {
      filename: f.filename,
      projectId: v.project_id || null,
      versionId: v.id || null,
      versionNumber: v.version_number || null,
      slug: project?.slug || null,
      title: project?.title || null,
      iconUrl: project?.icon_url || null,
      sha1: f.sha1,
      installedAt: new Date().toISOString(),
    };
    indexDirty = true;
  }
  if (indexDirty) writeIndex(type, idx);

  return fps.map((f) => {
    const entry = idx[f.filename];
    const v = lookup[f.sha1];
    const project = v ? projects[v.project_id] : null;
    const projectId = entry?.projectId || v?.project_id || null;
    return {
      filename: f.filename,
      size: f.size,
      sha1: f.sha1,
      versionId: entry?.versionId || v?.id || null,
      projectId,
      project_id: projectId, 
      slug: entry?.slug || project?.slug || null,
      title: entry?.title || project?.title || f.filename.replace(/\.(jar|zip)$/i, ''),
      iconUrl: entry?.iconUrl || project?.icon_url || null,
      versionNumber: entry?.versionNumber || v?.version_number || null,
      knownBy: entry ? 'index' : (v ? 'modrinth' : 'unknown'),
    };
  });
}

async function isInstalled(type, projectId) {
  if (!projectId) return false;
  const idx = readIndex(type);
  for (const k of Object.keys(idx)) {
    if (idx[k]?.projectId === projectId) return true;
  }
  
  const installed = await listInstalled(type);
  return installed.some((i) => i.projectId === projectId);
}

async function downloadStream(url, dest, onProgress) {
  const tmp = dest + '.part';
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 120000,
    headers: { 'User-Agent': USER_AGENT },
  });
  const total = parseInt(res.headers['content-length'] || '0', 10);
  let downloaded = 0;
  let lastEmit = 0;
  const start = Date.now();
  await new Promise((resolve, reject) => {
    const w = fs.createWriteStream(tmp);
    res.data.on('data', (chunk) => {
      downloaded += chunk.length;
      const now = Date.now();
      if (typeof onProgress === 'function' && now - lastEmit >= 120) {
        lastEmit = now;
        const elapsed = (now - start) / 1000;
        const speed = elapsed > 0.3 ? downloaded / elapsed : 0;
        const eta = speed > 0 && total > 0 ? Math.round((total - downloaded) / speed) : 0;
        onProgress({
          filePercent: total > 0 ? (downloaded / total) * 100 : 0,
          downloaded, fileTotal: total, speed, eta,
        });
      }
    });
    res.data.pipe(w);
    w.on('finish', resolve);
    w.on('error',  (e) => { try { fs.unlinkSync(tmp); } catch {} reject(e); });
    res.data.on('error', (e) => { try { fs.unlinkSync(tmp); } catch {} reject(e); });
  });
  if (fs.existsSync(dest)) fs.unlinkSync(dest);
  fs.renameSync(tmp, dest);
}

async function install({ type = 'mod', projectId, versionId = null, targetDir = null, mcVersion = null, loader = null }, onProgress) {
  if (!projectId) throw new Error('NO_PROJECT_ID');
  const dir = targetDir || DIRS[type];
  if (!dir) throw new Error('UNKNOWN_TYPE');
  ensureDir(dir);

  if (!targetDir) {
    const existingIdx = readIndex(type);
    for (const k of Object.keys(existingIdx)) {
      const e = existingIdx[k];
      if (e?.projectId === projectId && (!versionId || e.versionId === versionId)) {
        if (typeof onProgress === 'function') {
          onProgress({ step: 'done', filename: e.filename, filePercent: 100, message: `Zaten yüklü: ${e.title || e.filename}` });
        }
        return { success: true, filename: e.filename, versionId: e.versionId || null, alreadyInstalled: true };
      }
    }
  }

  let version;
  if (versionId) {
    const v = await http().get(`/version/${encodeURIComponent(versionId)}`);
    version = v.data;
  } else {
    const versions = await getProjectVersions(projectId, type, mcVersion, loader);
    if (!versions.length) throw new Error('NO_COMPATIBLE_VERSION');
    version = versions[0];
  }
  const primary = version.files.find((f) => f.primary) || version.files[0];
  if (!primary) throw new Error('NO_FILE');

  let project = null;
  try { project = await getProject(projectId); } catch {  }

  const filename = primary.filename;
  const dest = path.join(dir, filename);
  if (typeof onProgress === 'function') {
    onProgress({ step: 'start', filename, filePercent: 0, message: `İndiriliyor: ${filename}` });
  }
  await downloadStream(primary.url, dest, (dl) => {
    if (typeof onProgress === 'function') {
      onProgress({ step: 'downloading', filename, ...dl, message: `İndiriliyor: ${filename}` });
    }
  });

  if (primary.hashes?.sha512) {
    const got = await sha512File(dest);
    if (got !== primary.hashes.sha512) {
      try { fs.unlinkSync(dest); } catch {}
      throw new Error('HASH_MISMATCH');
    }
  }

  let sha1 = null;
  try { sha1 = await sha1File(dest); } catch {}

  if (!targetDir) {
    setIndexEntry(type, filename, {
      projectId,
      versionId: version.id,
      versionNumber: version.version_number || null,
      slug: project?.slug || null,
      title: project?.title || filename.replace(/\.(jar|zip)$/i, ''),
      iconUrl: project?.icon_url || null,
      sha512: primary.hashes?.sha512 || null,
      sha1,
    });
  }

  if (typeof onProgress === 'function') {
    onProgress({ step: 'done', filename, filePercent: 100, message: `Yüklendi: ${filename}` });
  }
  return {
    success: true,
    filename,
    versionId: version.id,
    projectId,
    slug: project?.slug || null,
    title: project?.title || filename.replace(/\.(jar|zip)$/i, ''),
    iconUrl: project?.icon_url || null,
  };
}

async function uninstall({ type = 'mod', filename, projectId = null, targetDir = null }) {
  const dir = targetDir || DIRS[type];
  if (!dir) throw new Error('UNKNOWN_TYPE');

  let safe = filename ? path.basename(filename) : null;
  if (!safe && projectId && !targetDir) {
    const idx = readIndex(type);
    const match = Object.values(idx).find((e) => e?.projectId === projectId);
    if (match) safe = match.filename;
  }
  if (!safe) return { success: false, error: 'NOT_FOUND' };

  const target = path.join(dir, safe);
  if (fs.existsSync(target)) {
    try { fs.unlinkSync(target); }
    catch (err) { return { success: false, error: err.message }; }
  }
  if (!targetDir) removeIndexEntry(type, safe);
  return { success: true, filename: safe };
}

module.exports = {
  search,
  listCategories,
  getProject,
  getProjectVersions,
  listInstalled,
  isInstalled,
  install,
  uninstall,
  DEFAULT_MC_VERSION,
  DEFAULT_LOADER,
};
