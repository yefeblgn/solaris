'use strict';

const path = require('path');
const fs   = require('fs');
const crypto = require('crypto');
const axios  = require('axios');
const store  = require('./store');

const MANAGED_INDEX_FILE = '.solaris-managed.json';

function pruneOtherClientJars(cacheDir, keepFilename) {
  try {
    for (const f of fs.readdirSync(cacheDir)) {
      if (f !== keepFilename && f.startsWith('solaris-client-') && f.endsWith('.jar')) {
        try { fs.unlinkSync(path.join(cacheDir, f)); console.log('[modSync] Eski cache temizlendi:', f); } catch {}
      }
    }
  } catch {}
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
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

function sp(cb, step, message, percent, extra = {}) {
  if (typeof cb === 'function') cb({ step, message, percent: Math.min(100, Math.round(percent)), ...extra });
}

async function downloadFile(url, dest, headers = {}, onProgress) {
  const tmpDest = dest + '.tmp';
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 120000,
    headers: { 'User-Agent': 'SolarisLauncher/2.0', ...headers },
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
            speed, eta, downloaded, fileTotal: total,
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

function readManagedIndex(modsDir) {
  const idxPath = path.join(modsDir, MANAGED_INDEX_FILE);
  try {
    if (fs.existsSync(idxPath)) return JSON.parse(fs.readFileSync(idxPath, 'utf8'));
  } catch {}
  return {};
}

function writeManagedIndex(modsDir, index) {
  const idxPath = path.join(modsDir, MANAGED_INDEX_FILE);
  try {
    fs.writeFileSync(idxPath, JSON.stringify(index, null, 2), 'utf8');
  } catch (err) {
    console.warn('[modSync] Failed to write managed index:', err.message);
  }
}

async function syncModsForVersion(opts = {}) {
  const { mcVersion, loader = 'fabric', modsDir, accessToken, onProgress } = opts;

  if (!mcVersion || !modsDir) {
    return { success: false, synced: 0, downloaded: 0, removed: 0, error: 'missing_params' };
  }

  const apiBase = (process.env.VITE_API_BASE || 'https://api.example.com/api/v1').replace(/\/+$/, '');

  try {
    
    sp(onProgress, 'mod-sync', 'Mod manifesti alınıyor...', 5);

    const headers = { 'User-Agent': 'SolarisLauncher/2.0' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const settings = store.get('settings') || {};

    const solarisSettings = store.get('solarisSettings') || {};
    const betaKeysList = Array.isArray(solarisSettings.betaKeys) ? solarisSettings.betaKeys : [];
    const matchingKey = betaKeysList.find((k) => Array.isArray(k.versions) && k.versions.includes(mcVersion));
    const betaKey = matchingKey ? matchingKey.key : '';
    
    const betaBranch = betaKey ? 'beta' : (settings.betaBranch || 'public');

    let manifestRes;
    try {
      manifestRes = await axios.get(
        `${apiBase}/mods/manifest?mc=${encodeURIComponent(mcVersion)}&loader=${encodeURIComponent(loader)}&branch=${encodeURIComponent(betaBranch)}&beta_key=${encodeURIComponent(betaKey)}`,
        { timeout: 15000, headers, validateStatus: (s) => s < 500 },
      );
    } catch (err) {
      console.warn('[modSync] Manifest fetch failed:', err.message);
      sp(onProgress, 'mod-sync', 'Mod sunucusuna ulaşılamadı, atlanıyor', 100);
      return { success: true, synced: 0, downloaded: 0, removed: 0, skipped: true };
    }

    if (manifestRes.status === 401 || manifestRes.status === 403) {
      console.warn('[modSync] Auth failed for manifest, skipping mod sync');
      sp(onProgress, 'mod-sync', 'Mod senkronizasyonu yetki hatası, atlanıyor', 100);
      return { success: true, synced: 0, downloaded: 0, removed: 0, skipped: true };
    }

    const items = manifestRes.data?.items || [];
    if (items.length === 0) {
      sp(onProgress, 'mod-sync', `${mcVersion} için sunucu modu yok`, 100);
      
      const managed = readManagedIndex(modsDir);
      let removed = 0;
      for (const [filename] of Object.entries(managed)) {
        const fp = path.join(modsDir, filename);
        try { if (fs.existsSync(fp)) { fs.unlinkSync(fp); removed++; } } catch {}
      }
      if (removed > 0) writeManagedIndex(modsDir, {});
      return { success: true, synced: 0, downloaded: 0, removed };
    }

    ensureDir(modsDir);
    const managed = readManagedIndex(modsDir);
    const manifestFilenames = new Set(items.map((m) => m.filename));

    let removed = 0;
    for (const [filename] of Object.entries(managed)) {
      if (!manifestFilenames.has(filename)) {
        const fp = path.join(modsDir, filename);
        try {
          if (fs.existsSync(fp)) {
            fs.unlinkSync(fp);
            console.log('[modSync] Silindi (manifest dışı):', filename);
            removed++;
          }
        } catch {}
        delete managed[filename];
      }
    }

    const total = items.length;
    let downloadedCount = 0;

    for (let i = 0; i < total; i++) {
      const m = items[i];
      const dest = path.join(modsDir, m.filename);
      const basePercent = 10 + (i / total) * 85;

      let needsDownload = !fs.existsSync(dest);
      if (!needsDownload && m.sha256) {
        try {
          const localHash = await sha256File(dest);
          if (localHash !== m.sha256) {
            console.log('[modSync] Hash mismatch:', m.filename, 'local:', localHash, 'remote:', m.sha256);
            needsDownload = true;
          }
        } catch { needsDownload = true; }
      }

      if (needsDownload) {
        sp(onProgress, 'mod-sync', `İndiriliyor: ${m.filename} (${i + 1}/${total})`, basePercent, {
          filename: m.filename, current: i + 1, total, filePercent: 0,
        });

        const downloadUrl = `${apiBase}/mods/download/${encodeURIComponent(mcVersion)}/${encodeURIComponent(m.filename)}`;
        const dlHeaders = { 'User-Agent': 'SolarisLauncher/2.0' };
        if (m.download_token) dlHeaders['X-Mod-Token'] = m.download_token;

        try {
          await downloadFile(downloadUrl, dest, dlHeaders, (dlData) => {
            sp(onProgress, 'mod-sync', `İndiriliyor: ${m.filename} (${i + 1}/${total})`, basePercent, {
              filename: m.filename, current: i + 1, total, ...dlData,
            });
          });

          if (m.sha256) {
            const got = await sha256File(dest);
            if (got !== m.sha256) {
              try { fs.unlinkSync(dest); } catch {}
              console.error('[modSync] Hash doğrulama başarısız:', m.filename);
              continue; 
            }
          }

          downloadedCount++;
          console.log('[modSync] İndirildi:', m.filename);
        } catch (err) {
          console.error('[modSync] İndirme hatası:', m.filename, err.message);
          
          continue;
        }
      } else {
        sp(onProgress, 'mod-sync', `Kontrol: ${m.filename} (${i + 1}/${total})`, 10 + ((i + 1) / total) * 85, {
          filename: m.filename, current: i + 1, total,
        });
      }

      managed[m.filename] = {
        slug: m.slug,
        sha256: m.sha256 || '',
        size: m.size || 0,
        syncedAt: new Date().toISOString(),
      };
    }

    writeManagedIndex(modsDir, managed);

    sp(onProgress, 'mod-sync', `${total} mod hazır (${downloadedCount} yeni indirildi)`, 100);
    return { success: true, synced: total, downloaded: downloadedCount, removed };
  } catch (err) {
    console.error('[modSync] Sync error:', err.message);
    sp(onProgress, 'mod-sync', `Mod senkronizasyonu hatası: ${err.message}`, 100);
    return { success: false, synced: 0, downloaded: 0, removed: 0, error: err.message };
  }
}

async function syncSolarisClient(opts = {}) {
  const { gameDir, mcVersion, loader = 'fabric', accessToken, onProgress } = opts;

  const clientChannel = opts.clientChannel || null;

  let _isPackaged = true;
  try { _isPackaged = require('electron').app?.isPackaged !== false; } catch { _isPackaged = true; }
  const preferCache = process.env.SOLARIS_PREFER_CACHE === 'true';
  if (mcVersion === '1.21.1' && !_isPackaged && !preferCache) {
    console.log('[modSync] Dev mode: skipping solaris-client sync for 1.21.1 (using local build).');
    return { success: true, skipped: true };
  }

  if (!gameDir || !mcVersion) {
    return { success: false, skipped: true, error: 'missing_params' };
  }

  const cacheDir = path.join(gameDir, 'solaris-client-cache');
  const apiBase  = (process.env.VITE_API_BASE || 'https://api.example.com/api/v1').replace(/\/+$/, '');

  try {
    sp(onProgress, 'mod-sync', 'Solaris Client güncelleme kontrol ediliyor...', 5);

    const headers = { 'User-Agent': 'SolarisLauncher/2.0' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const settings = store.get('settings') || {};
    const solarisSettings = store.get('solarisSettings') || {};
    const betaKeysList2 = Array.isArray(solarisSettings.betaKeys) ? solarisSettings.betaKeys : [];
    const matchingKey2 = betaKeysList2.find((k) => Array.isArray(k.versions) && k.versions.includes(mcVersion));
    const betaKey2 = matchingKey2 ? matchingKey2.key : '';

    const channelApplies = clientChannel && !['1.21.11'].includes(mcVersion);
    const betaBranch2 = channelApplies
      ? clientChannel
      : (betaKey2 ? 'beta' : (settings.betaBranch || 'public'));

    const isBeta = ['1.21.11'].includes(mcVersion);
    let manifestRes;
    try {
      manifestRes = await axios.get(
        `${apiBase}/mods/manifest?mc=${encodeURIComponent(mcVersion)}&loader=${encodeURIComponent(loader)}&branch=${encodeURIComponent(betaBranch2)}&beta_key=${encodeURIComponent(betaKey2)}`,
        { timeout: 15000, headers, validateStatus: (s) => s < 500 },
      );
    } catch (err) {
      if (isBeta) {
        throw new Error('BETA_ACCESS_DENIED');
      }
      console.warn('[modSync] Manifest fetch failed, using cached/fallback JAR:', err.message);
      sp(onProgress, 'mod-sync', 'Sunucuya ulaşılamadı, kayıtlı mod kullanılacak', 100);
      return { success: true, skipped: true };
    }

    if (manifestRes.status === 401 || manifestRes.status === 403) {
      if (isBeta) {
        throw new Error('BETA_ACCESS_DENIED');
      }
      console.warn('[modSync] Auth failed, using cached/fallback JAR');
      sp(onProgress, 'mod-sync', 'Yetki hatası, kayıtlı mod kullanılacak', 100);
      return { success: true, skipped: true };
    }

    const items = (manifestRes.data?.items || []).filter((m) =>
      m.filename && m.filename.startsWith('solaris-client-') && m.filename.endsWith('.jar')
    );

    if (items.length === 0) {
      sp(onProgress, 'mod-sync', `${mcVersion} için yeni güncelleme yok, devam ediliyor`, 100);
      return { success: true, skipped: true };
    }

    ensureDir(cacheDir);
    const m    = items[0]; 
    const dest = path.join(cacheDir, m.filename);

    let needsDownload = !fs.existsSync(dest);
    if (!needsDownload && m.sha256) {
      try {
        const localHash = await sha256File(dest);
        if (localHash !== m.sha256) {
          console.log('[modSync] Solaris Client güncel değil, yeniden indiriliyor...');
          needsDownload = true;
        }
      } catch { needsDownload = true; }
    }

    if (!needsDownload) {

      pruneOtherClientJars(cacheDir, m.filename);
      sp(onProgress, 'mod-sync', 'Solaris Client güncel ✓', 100);
      return { success: true, jarPath: dest, updated: false };
    }

    sp(onProgress, 'mod-sync', `Solaris Client indiriliyor: ${m.filename}`, 20);

    const downloadUrl = `${apiBase}/mods/download/${encodeURIComponent(mcVersion)}/${encodeURIComponent(m.filename)}`;
    const dlHeaders   = { 'User-Agent': 'SolarisLauncher/2.0' };
    if (m.download_token) dlHeaders['X-Mod-Token'] = m.download_token;

    await downloadFile(downloadUrl, dest, dlHeaders, (dlData) => {
      sp(onProgress, 'mod-sync', `Solaris Client indiriliyor: ${m.filename}`, 20 + (dlData.filePercent || 0) * 0.75, dlData);
    });

    if (m.sha256) {
      const got = await sha256File(dest);
      if (got !== m.sha256) {
        try { fs.unlinkSync(dest); } catch {}
        console.error('[modSync] Solaris Client hash doğrulama başarısız!');
        return { success: false, error: 'hash_mismatch' };
      }
    }

    pruneOtherClientJars(cacheDir, m.filename);

    sp(onProgress, 'mod-sync', 'Solaris Client güncellendi ✓', 100);
    console.log('[modSync] Solaris Client indirildi:', m.filename);
    return { success: true, jarPath: dest, updated: true };

  } catch (err) {
    console.error('[modSync] Solaris Client sync hatası:', err.message);
    sp(onProgress, 'mod-sync', 'İndirme hatası, kayıtlı mod kullanılacak', 100);
    return { success: false, skipped: true, error: err.message };
  }
}

module.exports = { syncModsForVersion, syncSolarisClient };
