'use strict';

const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { app } = require('electron');
const axios = require('axios');
const crypto = require('crypto');
const { Client, Authenticator } = require('minecraft-launcher-core');
const store = require('./store');
const modSync = require('./modSync');
const logManager = require('./logManager');

const MC_VERSION    = '1.21.1';

let _mcProcess      = null;   
let _launchAborted  = false;  
const GAME_DIR      = path.join(app.getPath('appData'), 'SolarisLauncher');
const MODS_DIR      = path.join(GAME_DIR, 'mods');
const VERSIONS_DIR  = path.join(GAME_DIR, 'versions');
const RUNTIME_DIR   = path.join(GAME_DIR, 'runtime');
const JRE_DIR       = path.join(RUNTIME_DIR, 'jre21');
const JRE_BIN       = path.join(JRE_DIR, 'bin', process.platform === 'win32' ? 'javaw.exe' : 'java');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function sp(cb, step, message, percent, extra = {}) {
  if (typeof cb === 'function') cb({ step, message, percent: Math.min(100, Math.round(percent)), ...extra });
}

async function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const s = fs.createReadStream(filePath);
    s.on('data', (d) => hash.update(d));
    s.on('end',  () => resolve(hash.digest('hex')));
    s.on('error', reject);
  });
}

async function downloadFile(url, dest, onProgress) {
  const tmpDest = dest + '.tmp';
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 120000,
    headers: { 'User-Agent': 'BLGNLauncher/2.0' },
  });

  const total = parseInt(res.headers['content-length'] || '0', 10);
  let downloaded = 0;
  let lastEmit = 0;
  const startTime = Date.now();

  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(tmpDest);
    res.data.on('data', (chunk) => {
      downloaded += chunk.length;
      if (typeof onProgress === 'function') {
        const now = Date.now();
        if (now - lastEmit >= 120) { 
          lastEmit = now;
          const elapsed = (now - startTime) / 1000;
          const speed   = elapsed > 0.3 ? downloaded / elapsed : 0;
          const eta     = speed > 0 && total > 0 ? Math.round((total - downloaded) / speed) : 0;
          onProgress({
            filePercent: total > 0 ? (downloaded / total) * 100 : 0,
            speed,
            eta,
            downloaded,
            fileTotal: total,
          });
        }
      }
    });
    res.data.pipe(writer);
    writer.on('finish', resolve);
    writer.on('error',  (e) => { try { fs.unlinkSync(tmpDest); } catch {} reject(e); });
    res.data.on('error', (e) => { try { fs.unlinkSync(tmpDest); } catch {} reject(e); });
  });

  if (fs.existsSync(dest)) fs.unlinkSync(dest);
  fs.renameSync(tmpDest, dest);
}

async function downloadBundledJRE(onProgress) {
  sp(onProgress, 'java', 'Java 21 JRE indirme URL\'si alınıyor...', 5);

  const adoptiumRes = await axios.get(
    'https://api.adoptium.net/v3/assets/latest/21/hotspot?os=windows&architecture=x64&image_type=jre',
    { timeout: 30000, headers: { 'User-Agent': 'BLGNLauncher/2.0' } }
  );

  const asset = adoptiumRes.data?.[0];
  if (!asset) throw new Error('Adoptium API\'den JRE bilgisi alınamadı');

  const downloadUrl = asset.binary?.package?.link;
  if (!downloadUrl) throw new Error('JRE indirme URL\'si bulunamadı');

  ensureDir(RUNTIME_DIR);
  const zipPath = path.join(RUNTIME_DIR, 'jre21.zip');

  sp(onProgress, 'java', 'Java 21 JRE indiriliyor...', 10);
  await downloadFile(downloadUrl, zipPath, (dlData) => {
    const pct = 10 + (dlData.filePercent || 0) * 0.7;
    sp(onProgress, 'java', 'Java 21 JRE indiriliyor...', pct, dlData);
  });

  sp(onProgress, 'java', 'Java 21 çıkartılıyor...', 82);

  await new Promise((resolve, reject) => {
    const { spawn } = require('child_process');
    const ps = spawn('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command',
      `Expand-Archive -Path "${zipPath}" -DestinationPath "${RUNTIME_DIR}" -Force`,
    ]);
    ps.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`PowerShell çıkartma hatası (kod: ${code})`));
    });
    ps.on('error', reject);
  });

  const entries = fs.readdirSync(RUNTIME_DIR);
  for (const entry of entries) {
    if (entry === 'jre21' || entry === 'jre21.zip') continue;
    const full = path.join(RUNTIME_DIR, entry);
    if (fs.statSync(full).isDirectory()) {
      if (fs.existsSync(JRE_DIR)) fs.rmSync(JRE_DIR, { recursive: true, force: true });
      fs.renameSync(full, JRE_DIR);
      break;
    }
  }

  try { fs.unlinkSync(zipPath); } catch (_) {}

  sp(onProgress, 'java', 'Java 21 kuruldu ✓', 100);
}

function detectJava() {
  return new Promise((resolve) => {

    if (fs.existsSync(JRE_BIN)) {
      return resolve(JRE_BIN);
    }

    const candidates = [];
    const custom = store.get('settings.javaPath');
    if (custom) candidates.push(custom);
    candidates.push('java');

    let checked = 0;
    let found   = null;

    for (const c of candidates) {
      let testCmd = c;
      if (process.platform === 'win32' && typeof c === 'string') {
        if (c.toLowerCase() === 'javaw') {
          testCmd = 'java';
        } else if (c.toLowerCase().endsWith('javaw.exe')) {
          testCmd = c.substring(0, c.length - 9) + 'java.exe';
        }
      }
      execFile(testCmd, ['-version'], { timeout: 8000 }, (err, stdout, stderr) => {
        if (!found && !err) {
          const out   = (stderr || stdout || '').toString();
          const match = out.match(/version "(\d+)/);
          if (match && parseInt(match[1], 10) >= 21) found = c;
        }
        if (++checked === candidates.length) {
          if (found && process.platform === 'win32') {
            if (found.toLowerCase() === 'java') {
              found = 'javaw';
            } else if (found.toLowerCase().endsWith('java.exe')) {
              found = found.substring(0, found.length - 8) + 'javaw.exe';
            }
          }
          resolve(found);
        }
      });
    }
  });
}

async function installVanilla(onProgress) {
  const versionDir  = path.join(VERSIONS_DIR, MC_VERSION);
  const versionJson = path.join(versionDir, `${MC_VERSION}.json`);

  if (fs.existsSync(versionJson)) {
    sp(onProgress, 'vanilla', `Minecraft ${MC_VERSION} hazır`, 100);
    return;
  }

  sp(onProgress, 'vanilla', 'Mojang sürüm listesi alınıyor...', 10);

  const manifestRes = await axios.get(
    'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json',
    { timeout: 20000 }
  );
  const entry = manifestRes.data.versions.find((v) => v.id === MC_VERSION);
  if (!entry) throw new Error(`Sürüm bulunamadı: ${MC_VERSION}`);

  sp(onProgress, 'vanilla', `Minecraft ${MC_VERSION} profili indiriliyor...`, 55);

  const vRes = await axios.get(entry.url, { timeout: 20000 });
  ensureDir(versionDir);
  fs.writeFileSync(versionJson, JSON.stringify(vRes.data, null, 2), 'utf8');

  sp(onProgress, 'vanilla', `Minecraft ${MC_VERSION} profili kaydedildi`, 100);
}

async function installFabric(onProgress) {
  sp(onProgress, 'fabric', 'Fabric loader versiyonu kontrol ediliyor...', 5);

  let loaderVersion = store.get('minecraft.fabricVersion');
  if (!loaderVersion) {
    const res = await axios.get(
      `https://meta.fabricmc.net/v2/versions/loader/${MC_VERSION}`,
      { timeout: 20000 }
    );
    loaderVersion = res.data[0]?.loader?.version;
    if (!loaderVersion) throw new Error('Fabric loader versiyonu alınamadı');
    store.set('minecraft.fabricVersion', loaderVersion);
  }

  const fabricVersionId = `fabric-loader-${loaderVersion}-${MC_VERSION}`;
  const versionDir      = path.join(VERSIONS_DIR, fabricVersionId);
  const versionJson     = path.join(versionDir, `${fabricVersionId}.json`);

  if (fs.existsSync(versionJson)) {
    sp(onProgress, 'fabric', `Fabric ${loaderVersion} hazır`, 100);
    return fabricVersionId;
  }

  sp(onProgress, 'fabric', `Fabric ${loaderVersion} indiriliyor...`, 50);

  const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${MC_VERSION}/${loaderVersion}/profile/json`;
  const profileRes = await axios.get(profileUrl, { timeout: 20000 });

  ensureDir(versionDir);
  fs.writeFileSync(versionJson, JSON.stringify(profileRes.data, null, 2), 'utf8');

  sp(onProgress, 'fabric', `Fabric ${loaderVersion} kuruldu`, 100);
  return fabricVersionId;
}

async function fetchBackendManifest() {
  const base = (process.env.BACKEND_API_BASE || 'https://api.example.com/api/v1').replace(/\/+$/, '');
  const url = `${base}/mods/manifest?mc=${encodeURIComponent(MC_VERSION)}&loader=fabric`;
  try {
    const res = await axios.get(url, {
      timeout: 12000,
      headers: { 'User-Agent': 'BLGNLauncher/2.0' },
      validateStatus: (s) => s < 500,
    });
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.data?.items) && res.data.items.length > 0) {
      return res.data.items;
    }
  } catch (err) {
    console.warn('[Mods] Backend manifest unavailable, falling back to S3:', err.message);
  }
  return null;
}

async function syncModsFromManifest(items, onProgress) {
  ensureDir(MODS_DIR);
  const valid = items.filter((m) => m.filename && m.url);
  const listedFilenames = new Set(valid.map((m) => m.filename));

  for (const f of fs.readdirSync(MODS_DIR).filter((f) => f.endsWith('.jar'))) {
    if (!listedFilenames.has(f)) {
      try { fs.unlinkSync(path.join(MODS_DIR, f)); } catch {}
      console.log('[Mods] Silindi (manifest dışı):', f);
    }
  }

  const total = valid.length;
  let downloadedCount = 0;

  for (let i = 0; i < total; i++) {
    const m = valid[i];
    const dest = path.join(MODS_DIR, m.filename);
    const basePercent = 10 + (i / total) * 85;

    let needsDownload = !fs.existsSync(dest);
    if (!needsDownload && m.sha256) {
      try {
        const localHash = await sha256File(dest);
        if (localHash !== m.sha256) needsDownload = true;
      } catch { needsDownload = true; }
    }

    if (needsDownload) {
      sp(onProgress, 'mods', `İndiriliyor: ${m.filename} (${i + 1}/${total})`, basePercent, {
        filename: m.filename, current: i + 1, total, filePercent: 0,
      });
      await downloadFile(m.url, dest, (dlData) => {
        sp(onProgress, 'mods', `İndiriliyor: ${m.filename} (${i + 1}/${total})`, basePercent, {
          filename: m.filename, current: i + 1, total, ...dlData,
        });
      });
      
      if (m.sha256) {
        try {
          const got = await sha256File(dest);
          if (got !== m.sha256) {
            try { fs.unlinkSync(dest); } catch {}
            throw new Error(`Hash mismatch: ${m.filename}`);
          }
        } catch (err) {
          console.error('[Mods] Hash check failed:', err.message);
          throw err;
        }
      }
      downloadedCount++;
    } else {
      sp(onProgress, 'mods', `Kontrol: ${m.filename} (${i + 1}/${total})`, 10 + ((i + 1) / total) * 85, {
        filename: m.filename, current: i + 1, total,
      });
    }
  }

  sp(onProgress, 'mods', `${total} mod hazır (${downloadedCount} yeni indirildi)`, 100);
  return { success: true, count: total, source: 'manifest' };
}

async function syncMods(onProgress) {
  sp(onProgress, 'mods', 'Mod senkronizasyonu artık profillere göre yapılıyor', 100);
  return { success: true, count: 0, disabled: true };
}

async function _legacySyncMods(onProgress) {
  
  sp(onProgress, 'mods', 'Mod manifesti alınıyor...', 5);
  const items = await fetchBackendManifest();
  if (items) {
    return syncModsFromManifest(items, onProgress);
  }

  const S3_BUCKET    = 'animecixgames';
  const S3_REGION    = 'eu-north-1';
  const S3_PREFIX    = 'mods/';
  const listUrl      = `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com/?prefix=${encodeURIComponent(S3_PREFIX)}`;
  const downloadBase = `https://${S3_BUCKET}.s3.amazonaws.com/${S3_PREFIX}`; 

  const listRes = await axios.get(listUrl, {
    timeout: 30000,
    responseType: 'text',
    headers: { 'User-Agent': 'BLGNLauncher/2.0' },
  });

  const xmlText = typeof listRes.data === 'string' ? listRes.data : String(listRes.data);

  const etagMap = {};
  for (const block of xmlText.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const keyMatch  = block[1].match(/<Key>([^<]+)<\/Key>/);
    const etagMatch = block[1].match(/<ETag>"?([^"<]+)"?<\/ETag>/);
    const sizeMatch = block[1].match(/<Size>(\d+)<\/Size>/);
    if (keyMatch && sizeMatch && parseInt(sizeMatch[1], 10) > 0) {
      const key = keyMatch[1];
      if (key.endsWith('.jar')) {
        etagMap[key] = etagMatch ? etagMatch[1].replace(/"/g, '').trim() : '';
      }
    }
  }

  const modKeys = Object.keys(etagMap);
  if (modKeys.length === 0) {
    sp(onProgress, 'mods', 'S3\'te mod bulunamadı', 100);
    return { success: true, count: 0 };
  }

  ensureDir(MODS_DIR);

  const listedFilenames = new Set(modKeys.map((k) => k.split('/').pop()));
  for (const f of fs.readdirSync(MODS_DIR).filter((f) => f.endsWith('.jar'))) {
    if (!listedFilenames.has(f)) {
      fs.unlinkSync(path.join(MODS_DIR, f));
      console.log('[Mods] Silindi (listede yok):', f);
    }
  }

  const etagCachePath = path.join(MODS_DIR, '.etag-cache.json');
  let etagCache = {};
  try {
    if (fs.existsSync(etagCachePath)) etagCache = JSON.parse(fs.readFileSync(etagCachePath, 'utf8'));
  } catch (_) {}

  const total = modKeys.length;
  let downloadedCount = 0;

  for (let i = 0; i < total; i++) {
    const key        = modKeys[i];
    const filename   = key.split('/').pop();           
    const dest       = path.join(MODS_DIR, filename);
    const remoteEtag = etagMap[key];

    let needsDownload = !fs.existsSync(dest);
    if (!needsDownload && remoteEtag && etagCache[filename] !== remoteEtag) {
      needsDownload = true;
    }

    if (needsDownload) {
      const encodedFilename = filename.split('/').map((seg) => encodeURIComponent(seg)).join('/');
      const modUrl          = `${downloadBase}${encodedFilename}`;
      const basePercent     = 10 + (i / total) * 85;
      sp(onProgress, 'mods', `İndiriliyor: ${filename} (${i + 1}/${total})`, basePercent, {
        filename, current: i + 1, total, filePercent: 0, speed: 0, eta: 0,
      });
      await downloadFile(modUrl, dest, (dlData) => {
        sp(onProgress, 'mods', `İndiriliyor: ${filename} (${i + 1}/${total})`, basePercent, {
          filename, current: i + 1, total, ...dlData,
        });
      });
      if (remoteEtag) etagCache[filename] = remoteEtag;
      downloadedCount++;
    } else {
      sp(onProgress, 'mods', `Kontrol: ${filename} (${i + 1}/${total})`, 10 + ((i + 1) / total) * 85, {
        filename, current: i + 1, total,
      });
    }
  }

  try { fs.writeFileSync(etagCachePath, JSON.stringify(etagCache, null, 2), 'utf8'); } catch (_) {}

  sp(onProgress, 'mods', `${total} mod hazır (${downloadedCount} yeni indirildi)`, 100);
  return { success: true, count: total };
}

function killGame() {
  _launchAborted = true;
  if (_mcProcess) {
    try {
      if (process.platform === 'win32') {
        const { execSync } = require('child_process');
        execSync(`taskkill /F /T /PID ${_mcProcess.pid}`, { stdio: 'ignore' });
      } else {
        _mcProcess.kill('SIGKILL');
      }
    } catch (e) {
      try { _mcProcess.kill('SIGKILL'); } catch {}
    }
    _mcProcess = null;
  }
}

function cancelLaunch() {
  _launchAborted = true;
}

async function installAll(onProgress) {
  ensureDir(GAME_DIR);

  sp(onProgress, 'java', 'Java kontrol ediliyor...', 2);
  let javaPath = await detectJava();

  if (!javaPath) {
    console.log('[Launcher] Java not found — downloading bundled JRE 21');
    try {
      await downloadBundledJRE((p) => {
        const { step, message, percent, ...extra } = p;
        sp(onProgress, step, message, 2 + (percent || 0) * 0.12, extra);
      });
      javaPath = await detectJava();
    } catch (err) {
      console.error('[Launcher] JRE download failed:', err.message);
      return { success: false, error: 'JAVA_DOWNLOAD_FAILED', message: `Java 21 indirilemedi: ${err.message}` };
    }
  }

  if (!javaPath) {
    return { success: false, error: 'JAVA_NOT_FOUND', message: 'Java 21 kurulamadı.' };
  }
  sp(onProgress, 'java', 'Java hazır ✓', 15);

  try {
    await installVanilla((p) => sp(onProgress, p.step, p.message, 5 + p.percent * 0.15));
  } catch (err) {
    console.error('[Launcher] Vanilla error:', err.message);
    return { success: false, error: 'VANILLA_ERROR', message: `Minecraft indirme hatası: ${err.message}` };
  }

  let fabricVersionId;
  try {
    fabricVersionId = await installFabric((p) => sp(onProgress, p.step, p.message, 20 + p.percent * 0.12));
  } catch (err) {
    console.error('[Launcher] Fabric error:', err.message);
    return { success: false, error: 'FABRIC_ERROR', message: `Fabric kurulum hatası: ${err.message}` };
  }

  store.set('minecraft.installedVersion', fabricVersionId);
  sp(onProgress, 'done', 'Kurulum tamamlandı! ✓', 100);
  return { success: true, fabricVersionId };
}

async function getInstallStatus() {

  let installed = false;
  let installedVersionId = null;
  try {
    const profilesModule = require('./profiles');
    const activeId = profilesModule.getActiveProfile(store);
    const data = profilesModule.readProfileJson(activeId) || {};
    const mc = data.mcVersion || profilesModule.DEFAULT_MC_VERSION;
    const loader = data.loader || profilesModule.DEFAULT_LOADER;
    
    if (fs.existsSync(path.join(VERSIONS_DIR, mc, `${mc}.json`))) {
      installed = true;
      installedVersionId = mc;
    }
    if (loader === 'fabric' && data.loaderVersion) {
      const id = `fabric-loader-${data.loaderVersion}-${mc}`;
      if (fs.existsSync(path.join(VERSIONS_DIR, id, `${id}.json`))) {
        installed = true;
        installedVersionId = id;
      }
    }
  } catch {}

  const javaOk = fs.existsSync(JRE_BIN);

  let modCount = 0;
  if (fs.existsSync(MODS_DIR)) {
    modCount = fs.readdirSync(MODS_DIR).filter((f) => f.endsWith('.jar')).length;
  }

  return { installed, installedVersionId, javaOk, modCount };
}

async function launch(nickname, onProgress, onClose, options = {}) {
  _launchAborted = false;
  _mcProcess = null;
  logManager.clearLogs();
  try {

    const profilesModule = require('./profiles');
    const activeId = profilesModule.getActiveProfile(store);
    const serverProfileId = options.serverProfileId || null;
    const launchProfileId = serverProfileId || activeId;
    const profileData = profilesModule.readProfileJson(launchProfileId) || {};
    const mcVersion = profileData.mcVersion || profilesModule.DEFAULT_MC_VERSION;
    const profileLoader = profileData.loader || profilesModule.DEFAULT_LOADER;

    const loader = profilesModule.resolveInstallLoader(profileLoader, mcVersion);

    sp(onProgress, 'install', 'Sürüm kontrol ediliyor...', 5);
    const versionInstaller = require('./versionInstaller');
    let versionId;
    try {
      const installed = await versionInstaller.ensureVersion(
        { mcVersion, loader, loaderVersion: profileData.loaderVersion },
        (p) => sp(onProgress, p.step || 'install', p.message || '', 5 + (p.percent || 0) * 0.55, p),
      );
      versionId = installed.versionId;
    } catch (err) {
      console.error('[Launcher] Version install error:', err.message);
      return { success: false, error: 'VERSION_INSTALL_ERROR', message: err.message };
    }
    if (_launchAborted) return { success: false, error: 'CANCELLED', message: 'Launch cancelled.' };

    try {
      if (serverProfileId) {
        profilesModule.syncForServerLaunch(serverProfileId, activeId);
      } else {
        profilesModule.syncProfileToGameDir(activeId);
      }
    } catch (err) {
      console.warn('[Launcher] Profile sync warning:', err.message);
    }

    try {
      const secureStore = require('./secureStore');
      const jwt = secureStore.get('auth.access');
      sp(onProgress, 'mod-sync', 'Solaris Client kontrol ediliyor...', 58);

      try {
        const fs = require('fs');
        fs.appendFileSync(
          'c:/Users/ucark/Desktop/MineciXLauncher/launcher_debug.log',
          `[launcher] mcVersion: ${mcVersion}, clientChannel: ${options.clientChannel}, preferCache: ${process.env.SOLARIS_PREFER_CACHE}\n`
        );
      } catch (e) {}

      await modSync.syncSolarisClient({
        gameDir: GAME_DIR,
        mcVersion,
        loader: profileLoader === 'solaris-client' ? 'fabric' : loader,
        accessToken: jwt || null,
        clientChannel: options.clientChannel || null,
        onProgress: (p) => sp(onProgress, p.step || 'mod-sync', p.message || '', 55 + (p.percent || 0) * 0.07, p),
      });
    } catch (err) {
      console.warn('[Launcher] Solaris Client sync failed:', err.message);
      if (err.message === 'BETA_ACCESS_DENIED') {
        return { success: false, error: 'BETA_ACCESS_DENIED', message: 'Bu beta sürümüne erişim yetkiniz bulunmuyor.' };
      }
    }
    if (_launchAborted) return { success: false, error: 'CANCELLED', message: 'Launch cancelled.' };

    sp(onProgress, 'launch', 'Java kontrol ediliyor...', 62);
    let javaPath = await detectJava();
    if (!javaPath) {
      try {
        await downloadBundledJRE((p) => sp(onProgress, p.step || 'java', p.message || '', 55 + (p.percent || 0) * 0.07));
        javaPath = await detectJava();
      } catch (err) {
        return { success: false, error: 'JAVA_DOWNLOAD_FAILED', message: err.message };
      }
    }
    if (!javaPath) {
      return { success: false, error: 'JAVA_NOT_FOUND', message: 'Java 21+ bulunamadı.' };
    }

    const settings = store.get('settings') || {};
    const resolution = settings.resolution || '1600x900';
    const [resW, resH] = resolution.split('x').map((n) => parseInt(n, 10));
    const connectHost = options.serverHost || null;
    const connectPort = parseInt(options.serverPort, 10) || 25565;

    const launcher = new Client();

    if (_launchAborted) return { success: false, error: 'CANCELLED', message: 'Launch cancelled.' };

    launcher.on('progress', (e) => {
      if (_launchAborted) return;
      const pct = e.total > 0 ? Math.round((e.task / e.total) * 100) : 0;
      sp(onProgress, 'downloading', `Dosyalar indiriliyor (${e.type}) %${pct}`, 65 + pct * 0.3);
    });
    launcher.on('debug', (e) => {
      console.log('[MC Debug]', e);
      logManager.addLog(`[DEBUG] ${e}`);
    });
    launcher.on('data',  (e) => {
      console.log('[MC Data]', e);
      logManager.addLog(e);
    });
    launcher.on('close', (code) => {
      console.log('[MC] Closed with code', code);
      _mcProcess = null;
      if (modBoot.cleanup) {
        try { modBoot.cleanup(); } catch {}
      }
      const crashInfo = logManager.analyzeCrash(code);
      if (typeof onClose === 'function') onClose({ exitCode: code, crash: crashInfo });
    });

    sp(onProgress, 'launch', 'Minecraft başlatılıyor...', 95);

    const customLaunchArgs = connectHost
      ? [
          '--quickPlayMultiplayer', `${connectHost}:${connectPort}`,
          '--server', connectHost,
          '--port',   String(connectPort),
        ]
      : undefined;

    if (connectHost) {
      console.log('[Launcher] Auto-connect →', `${connectHost}:${connectPort}`, '(profile:', launchProfileId + ')');
    }

    let authorization;
    console.log('[Launcher] Launch options:', { isPremium: options.isPremium, nickname, launchProfileId });
    try {
      const secureStore = require('./secureStore');
      const accessToken = secureStore.get('auth.access');
      console.log('[Launcher] Access token available:', !!accessToken, 'Premium flag:', options.isPremium);
      if (accessToken && options.isPremium) {
        const apiBase = process.env.VITE_API_BASE || 'https://api.example.com/api/v1';
        console.log('[Launcher] Fetching premium MC token from:', apiBase);
        const tokenRes = await axios.get(`${apiBase}/minecraft/launch-token`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 10000,
        });
        const { access_token: mcToken, uuid, username: mcUsername } = tokenRes.data;
        authorization = {
          access_token: mcToken,
          client_token: 'solaris',
          uuid,
          name: mcUsername || nickname,
          user_properties: '{}',
          meta: { type: 'msa', demo: false },
        };
        console.log('[Launcher] ✓ Premium launch as', mcUsername, 'UUID:', uuid);
      }
    } catch (err) {
      console.warn('[Launcher] Premium token fetch failed, falling back to offline:', err.message);
      console.warn('[Launcher] Error details:', err.response?.status, err.response?.data);
    }

    if (!authorization) {
      console.log('[Launcher] Using offline auth for', nickname);
      authorization = Authenticator.getAuth(nickname);
    }

    let modBoot = { jarCopied: false, jvmArgs: [], reason: null, cleanup: null };
    try {
      const clientModBoot = require('./clientModBoot');
      const secureStore   = require('./secureStore');
      sp(onProgress, 'mod', 'Solaris client modülü indiriliyor...', 93);
      let bridgeInfo = null;
      try { bridgeInfo = require('./modBridge').info(); } catch {}
      modBoot = await clientModBoot.inject({
        gameDir: GAME_DIR,
        mcVersion,
        secureStore,
        app,
        bridge: bridgeInfo,
        identity: (options.isPremium && authorization && authorization.meta?.type === 'msa')
          ? { uuid: authorization.uuid, username: authorization.name }
          : null,
      });
      if (modBoot.skipped)             console.log('[Launcher] Solaris mod skipped (unsupported MC version):', mcVersion);
      if (modBoot.jvmArgs.length > 0)  console.log('[Launcher] Solaris client mod injected for', mcVersion);
      if (modBoot.reason && !modBoot.skipped) console.log('[Launcher] Solaris client mod boot:', modBoot.reason);
    } catch (err) {
      console.warn('[Launcher] clientModBoot failed (continuing without mod):', err.message);
    }

    const performanceJvmArgs = [
      '-XX:+UnlockExperimentalVMOptions',
      '-XX:+UseG1GC',
      '-XX:G1NewSizePercent=20',
      '-XX:G1ReservePercent=20',
      '-XX:MaxGCPauseMillis=37',
      '-XX:G1HeapRegionSize=16M',
      '-XX:G1MixedGCCountTarget=3',
      '-XX:G1MixedGCLiveThresholdPercent=90',
      '-XX:+ParallelRefProcEnabled',
      '-XX:+PerfDisableSharedMem',
      '-XX:+DisableExplicitGC',
      '-XX:-OmitStackTraceInFastThrow',
      '-Dsodium.checks.issue899=false',
      '-Dsodium.checks.issue1486=false',
      '-Dsodium.checks.issue2048=false',
      '-Dfabric.loader.gui=false',
    ];

    const opts = {
      authorization,
      root: GAME_DIR,
      version: {
        number: mcVersion,
        type: 'release',
        custom: versionId,
      },
      memory: {
        max: settings.maxRam || '4G',
        min: settings.minRam || '1G',
      },
      javaPath,
      ...(customLaunchArgs ? { customLaunchArgs } : {}),
      customArgs: [...performanceJvmArgs, ...modBoot.jvmArgs],
      overrides: {
        gameDirectory: GAME_DIR,
        ...(settings.fullscreen ? { fullscreen: true } : {}),
        ...(resW && resH ? { width: resW, height: resH } : {}),
      },
    };

    const mcProc = await launcher.launch(opts);
    if (mcProc) _mcProcess = mcProc;

    if (_launchAborted) {
      killGame();
      return { success: false, error: 'CANCELLED', message: 'Launch cancelled.' };
    }

    sp(onProgress, 'running', 'Oyun başlatıldı!', 100);
    return { success: true };
  } catch (err) {
    console.error('[Launcher] Error:', err.message);
    return { success: false, error: 'LAUNCH_ERROR', message: err.message };
  }
}

module.exports = { installAll, syncMods, getInstallStatus, launch, downloadBundledJRE, JRE_BIN, killGame, cancelLaunch };
