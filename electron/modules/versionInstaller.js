'use strict';

const path = require('path');
const fs   = require('fs');
const { app } = require('electron');
const axios = require('axios');
const { spawn } = require('child_process');

const GAME_DIR     = path.join(app.getPath('appData'), 'SolarisLauncher');
const VERSIONS_DIR = path.join(GAME_DIR, 'versions');

const USER_AGENT = 'SolarisLauncher/2.0';

function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function step(cb, payload) { if (typeof cb === 'function') cb(payload); }

async function http(url, opts = {}) {
  return axios.get(url, {
    timeout: 25000,
    headers: { 'User-Agent': USER_AGENT, ...(opts.headers || {}) },
    ...opts,
  });
}

async function downloadToFile(url, dest, onProgress) {
  ensureDir(path.dirname(dest));
  const tmp = dest + '.tmp';
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 180000,
    headers: { 'User-Agent': USER_AGENT },
  });
  const total = parseInt(res.headers['content-length'] || '0', 10);
  let downloaded = 0;
  let lastEmit = 0;
  await new Promise((resolve, reject) => {
    const w = fs.createWriteStream(tmp);
    res.data.on('data', (chunk) => {
      downloaded += chunk.length;
      const now = Date.now();
      if (typeof onProgress === 'function' && now - lastEmit >= 140) {
        lastEmit = now;
        onProgress({ downloaded, total, percent: total > 0 ? (downloaded / total) * 100 : 0 });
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

async function installVanilla(mcVersion, onProgress) {
  const dir  = path.join(VERSIONS_DIR, mcVersion);
  const json = path.join(dir, `${mcVersion}.json`);
  if (fs.existsSync(json)) {
    step(onProgress, { step: 'vanilla', message: `${mcVersion} hazır`, percent: 100 });
    return { versionId: mcVersion };
  }
  step(onProgress, { step: 'vanilla', message: 'Mojang sürüm manifesti alınıyor...', percent: 10 });
  const manifest = await http('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  const entry = manifest.data.versions.find((v) => v.id === mcVersion);
  if (!entry) throw new Error(`Sürüm bulunamadı: ${mcVersion}`);
  step(onProgress, { step: 'vanilla', message: `${mcVersion} profili indiriliyor...`, percent: 55 });
  const v = await http(entry.url);
  ensureDir(dir);
  fs.writeFileSync(json, JSON.stringify(v.data, null, 2), 'utf8');
  step(onProgress, { step: 'vanilla', message: `${mcVersion} hazır`, percent: 100 });
  return { versionId: mcVersion };
}

async function installFabric(mcVersion, loaderVersion, onProgress) {
  step(onProgress, { step: 'fabric', message: 'Fabric loader çözümleniyor...', percent: 5 });

  await installVanilla(mcVersion, (p) =>
    step(onProgress, { ...p, step: 'fabric', message: p.message, percent: (p.percent || 0) * 0.35 }));

  let resolved = loaderVersion;
  if (!resolved) {
    const r = await http(`https://meta.fabricmc.net/v2/versions/loader/${mcVersion}`);
    resolved = r.data[0]?.loader?.version;
    if (!resolved) throw new Error('Fabric loader sürümü alınamadı');
  }

  const versionId = `fabric-loader-${resolved}-${mcVersion}`;
  const dir  = path.join(VERSIONS_DIR, versionId);
  const json = path.join(dir, `${versionId}.json`);
  if (fs.existsSync(json)) {
    step(onProgress, { step: 'fabric', message: `Fabric ${resolved} hazır`, percent: 100 });
    return { versionId, loaderVersion: resolved };
  }
  step(onProgress, { step: 'fabric', message: `Fabric ${resolved} indiriliyor...`, percent: 70 });
  const profile = await http(`https://meta.fabricmc.net/v2/versions/loader/${mcVersion}/${resolved}/profile/json`);
  ensureDir(dir);
  fs.writeFileSync(json, JSON.stringify(profile.data, null, 2), 'utf8');
  step(onProgress, { step: 'fabric', message: `Fabric ${resolved} hazır`, percent: 100 });
  return { versionId, loaderVersion: resolved };
}

function findInstalledForgeVersionId(mcVersion, forgeVersion) {
  if (!fs.existsSync(VERSIONS_DIR)) return null;
  const candidates = [
    `${mcVersion}-forge-${forgeVersion}`,
    `forge-${forgeVersion}`,
    `${mcVersion}-forge${forgeVersion}`,
  ];
  for (const id of candidates) {
    if (fs.existsSync(path.join(VERSIONS_DIR, id, `${id}.json`))) return id;
  }
  for (const entry of fs.readdirSync(VERSIONS_DIR)) {
    if (entry.includes('forge') && entry.includes(forgeVersion)) {
      const json = path.join(VERSIONS_DIR, entry, `${entry}.json`);
      if (fs.existsSync(json)) return entry;
    }
  }
  return null;
}

async function installForge(mcVersion, forgeVersion, onProgress, javaPath) {
  step(onProgress, { step: 'forge', message: 'Forge sürümü çözümleniyor...', percent: 5 });

  await installVanilla(mcVersion, (p) =>
    step(onProgress, { ...p, step: 'forge', message: p.message, percent: (p.percent || 0) * 0.25 }));

  let resolved = forgeVersion;
  if (!resolved) {
    const promos = await http('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json');
    resolved = promos.data?.promos?.[`${mcVersion}-recommended`] || promos.data?.promos?.[`${mcVersion}-latest`];
    if (!resolved) throw new Error(`Forge ${mcVersion} için sürüm bulunamadı`);
  }

  const existing = findInstalledForgeVersionId(mcVersion, resolved);
  if (existing) {
    step(onProgress, { step: 'forge', message: `Forge ${resolved} hazır`, percent: 100 });
    return { versionId: existing, loaderVersion: resolved };
  }

  const installerName = `forge-${mcVersion}-${resolved}-installer.jar`;
  const installerUrl  = `https://maven.minecraftforge.net/net/minecraftforge/forge/${mcVersion}-${resolved}/${installerName}`;
  const installerDir  = path.join(GAME_DIR, 'forge-installers');
  ensureDir(installerDir);
  const installerJar  = path.join(installerDir, installerName);

  step(onProgress, { step: 'forge', message: 'Forge installer indiriliyor...', percent: 35 });
  try {
    await downloadToFile(installerUrl, installerJar, (dl) => {
      step(onProgress, { step: 'forge', message: 'Forge installer indiriliyor...', percent: 35 + dl.percent * 0.3 });
    });
  } catch (err) {
    throw new Error(`Forge installer indirilemedi: ${err.message}`);
  }

  const launcherProfiles = path.join(GAME_DIR, 'launcher_profiles.json');
  if (!fs.existsSync(launcherProfiles)) {
    fs.writeFileSync(launcherProfiles, JSON.stringify({ profiles: {}, version: 3 }, null, 2), 'utf8');
  }

  step(onProgress, { step: 'forge', message: 'Forge kuruluyor (bu biraz sürebilir)...', percent: 75 });

  if (!javaPath) throw new Error('Forge kurulumu için Java gerekli');

  await new Promise((resolve, reject) => {
    const child = spawn(javaPath, ['-jar', installerJar, '--installClient', GAME_DIR], {
      cwd: GAME_DIR,
      windowsHide: true,
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.stdout.on('data', (d) => { console.log('[Forge]', d.toString().trim()); });
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Forge installer çıkış kodu ${code}: ${stderr.slice(0, 400)}`));
    });
    child.on('error', reject);
  });

  const installed = findInstalledForgeVersionId(mcVersion, resolved);
  if (!installed) throw new Error('Forge kuruldu ama versions/ klasöründe bulunamadı');

  step(onProgress, { step: 'forge', message: `Forge ${resolved} hazır`, percent: 100 });
  return { versionId: installed, loaderVersion: resolved };
}

async function listVanillaVersions({ includeSnapshots = false } = {}) {
  const r = await http('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');
  const all = r.data.versions || [];
  return all
    .filter((v) => includeSnapshots ? true : v.type === 'release')
    .map((v) => ({ id: v.id, type: v.type, releaseTime: v.releaseTime }));
}

async function listFabricMcVersions() {
  const r = await http('https://meta.fabricmc.net/v2/versions/game');
  return r.data.filter((v) => v.stable).map((v) => v.version);
}

async function listFabricLoaderVersions(mcVersion) {
  const r = await http(`https://meta.fabricmc.net/v2/versions/loader/${mcVersion}`);
  return r.data.map((entry) => entry.loader?.version).filter(Boolean);
}

async function listForgeVersions(mcVersion) {
  try {
    
    const r = await http(`https://files.minecraftforge.net/net/minecraftforge/forge/index_${mcVersion}.html`, {
      responseType: 'text',
      timeout: 15000,
    });
    const html = String(r.data || '');
    
    const versions = new Set();
    const re = new RegExp(`forge-${mcVersion.replace(/[.+]/g, '\\$&')}-(\\d+\\.\\d+\\.\\d+(?:\\.\\d+)?)`, 'g');
    let match;
    while ((match = re.exec(html))) versions.add(match[1]);
    return Array.from(versions);
  } catch {
    
    try {
      const p = await http('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json');
      const out = [];
      for (const k of ['recommended', 'latest']) {
        const v = p.data?.promos?.[`${mcVersion}-${k}`];
        if (v) out.push(v);
      }
      return out;
    } catch {
      return [];
    }
  }
}

async function ensureVersion({ mcVersion, loader, loaderVersion }, onProgress) {
  if (!mcVersion) throw new Error('mcVersion zorunlu');
  const lo = (loader || 'vanilla').toLowerCase();

  if (lo === 'vanilla') {
    const { versionId } = await installVanilla(mcVersion, onProgress);
    return { versionId, mcVersion, loader: 'vanilla' };
  }
  if (lo === 'fabric') {
    const { versionId, loaderVersion: lv } = await installFabric(mcVersion, loaderVersion, onProgress);
    return { versionId, mcVersion, loader: 'fabric', loaderVersion: lv };
  }
  if (lo === 'forge') {
    
    const launcher = require('./launcher');
    let javaPath = null;
    try {
      javaPath = require('fs').existsSync(launcher.JRE_BIN) ? launcher.JRE_BIN : null;
    } catch {}
    if (!javaPath) {
      
      await launcher.downloadBundledJRE((p) => step(onProgress, p));
      javaPath = launcher.JRE_BIN;
    }
    const { versionId, loaderVersion: lv } = await installForge(mcVersion, loaderVersion, onProgress, javaPath);
    return { versionId, mcVersion, loader: 'forge', loaderVersion: lv };
  }
  throw new Error(`Desteklenmeyen loader: ${loader}`);
}

module.exports = {
  ensureVersion,
  installVanilla,
  installFabric,
  installForge,
  listVanillaVersions,
  listFabricMcVersions,
  listFabricLoaderVersions,
  listForgeVersions,
};
