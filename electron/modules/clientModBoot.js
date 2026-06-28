'use strict';

const path = require('path');
const fs   = require('fs');
const crypto = require('crypto');
const os     = require('os');

const KEY = crypto.createHash('sha256').update('solaris-secure-mod-encryption-key-2026').digest();
const IV = crypto.createHash('md5').update('solaris-iv').digest();

function decryptFile(srcPath, destPath) {
  const data = fs.readFileSync(srcPath);
  const decipher = crypto.createDecipheriv('aes-256-cbc', KEY, IV);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  fs.writeFileSync(destPath, decrypted);
}

function isZipFile(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(4);
    fs.readSync(fd, buffer, 0, 4, 0);
    fs.closeSync(fd);
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  } catch (err) {
    console.error('[clientModBoot] Failed to read magic bytes:', err);
    return false;
  }
}

const VERSION_TO_SUBPROJECT = {
  '1.21':   'v1_21_0',
  '1.21.1': 'v1_21_1',
  '1.21.4': 'v1_21_4',
  '1.21.8': 'v1_21_8',
  '1.21.11': 'v1_21_11',
};

function _findWaveyCapesJar() {
  const WAVEYCAPES_FILENAME = 'waveycapes-fabric-1.9.2-mc1.21.1.jar';
  try {
    const { app } = require('electron');
    const isDev = app ? !app.isPackaged : true;

    if (isDev) {
      const repoRoot = path.resolve(__dirname, '..', '..');
      const devPath = path.join(repoRoot, 'mod', 'v1_21_1', 'libs', WAVEYCAPES_FILENAME);
      if (fs.existsSync(devPath)) {
        console.log('[clientModBoot] WaveyCapes JAR (dev):', devPath);
        return devPath;
      }
    }

    if (process.resourcesPath) {
      const prodPath = path.join(process.resourcesPath, 'waveycapes', WAVEYCAPES_FILENAME);
      if (fs.existsSync(prodPath)) {
        console.log('[clientModBoot] WaveyCapes JAR (prod):', prodPath);
        return prodPath;
      }
    }
  } catch (e) {
    console.warn('[clientModBoot] WaveyCapes JAR lookup failed:', e.message);
  }
  console.log('[clientModBoot] WaveyCapes JAR not found — launching without it');
  return null;
}

function _findSodiumJar() {
  const SODIUM_FILENAME = 'sodium-fabric-0.6.13+mc1.21.1.jar';
  try {
    const { app } = require('electron');
    const isDev = app ? !app.isPackaged : true;
    if (isDev) {
      const repoRoot = path.resolve(__dirname, '..', '..');
      const devPath = path.join(repoRoot, 'mod', 'v1_21_1', 'libs', SODIUM_FILENAME);
      if (fs.existsSync(devPath)) { console.log('[clientModBoot] Sodium JAR (dev):', devPath); return devPath; }
    }
    if (process.resourcesPath) {
      const prodPath = path.join(process.resourcesPath, 'sodium', SODIUM_FILENAME);
      if (fs.existsSync(prodPath)) { console.log('[clientModBoot] Sodium JAR (prod):', prodPath); return prodPath; }
    }
  } catch (e) {
    console.warn('[clientModBoot] Sodium JAR lookup failed:', e.message);
  }
  console.log('[clientModBoot] Sodium JAR not found — launching without bundled Sodium');
  return null;
}

function _findExtraOptimizationJar(resDir, filename) {
  try {
    const { app } = require('electron');
    const isDev = app ? !app.isPackaged : true;
    if (isDev) {
      const repoRoot = path.resolve(__dirname, '..', '..');
      const devPath = path.join(repoRoot, 'mod', 'v1_21_1', 'libs', filename);
      if (fs.existsSync(devPath)) { console.log(`[clientModBoot] ${resDir} JAR (dev):`, devPath); return devPath; }
    }
    if (process.resourcesPath) {
      const prodPath = path.join(process.resourcesPath, resDir, filename);
      if (fs.existsSync(prodPath)) { console.log(`[clientModBoot] ${resDir} JAR (prod):`, prodPath); return prodPath; }
    }
  } catch (e) {
    console.warn(`[clientModBoot] ${resDir} JAR lookup failed:`, e.message);
  }
  console.log(`[clientModBoot] ${resDir} JAR not found — launching without it`);
  return null;
}

function _readFabricModId(jarPath) {
  try {
    const AdmZip = require('adm-zip');
    const zip = new AdmZip(jarPath);
    const entry = zip.getEntry('fabric.mod.json');
    if (!entry) return null;
    const txt = entry.getData().toString('utf8');

    try {
      const parsed = JSON.parse(txt);
      return parsed && typeof parsed.id === 'string' ? parsed.id.toLowerCase() : null;
    } catch {
      const m = txt.match(/"id"\s*:\s*"([^"]+)"/);
      return m ? m[1].toLowerCase() : null;
    }
  } catch (e) {
    return null;
  }
}

function _collectUserModIds(gameDir) {
  const ids = new Set();
  try {
    const modsDir = path.join(gameDir, 'mods');
    if (!fs.existsSync(modsDir)) return ids;
    for (const file of fs.readdirSync(modsDir)) {
      if (!file.toLowerCase().endsWith('.jar')) continue;
      const id = _readFabricModId(path.join(modsDir, file));
      if (id) ids.add(id);
    }
  } catch (e) {
    console.warn('[clientModBoot] Could not scan user mods for conflicts:', e.message);
  }
  return ids;
}

function _pickJar(dir, mcVersion, allowDev = false, channel = null) {
  if (!fs.existsSync(dir)) return null;
  const token = `+mc${mcVersion}`; 
  const files = fs.readdirSync(dir).filter((f) => {
    if (!f.startsWith('solaris-client-') || !f.endsWith('.jar')) return false;
    if (f.endsWith('-sources.jar')) return false;
    if (f.endsWith('-dev.jar') && !allowDev) return false;

    if (!(f.includes(`${token}.`) || f.includes(`${token}-`))) return false;

    if (mcVersion === '1.21.1' && channel === 'beta' && !f.toLowerCase().includes('beta')) return false;
    if (mcVersion === '1.21.1' && channel === 'public' && f.toLowerCase().includes('beta')) return false;

    try { return fs.statSync(path.join(dir, f)).size >= 1024; } catch { return false; }
  });
  return files.length > 0 ? path.join(dir, files[0]) : null;
}

function _findBundledJar(mcVersion, gameDir) {
  const store = require('./store');
  const selectedBuild = store.get('solaris.selectedClientBuild');
  const channel = selectedBuild ? selectedBuild.channel : null;
  const preferCache = process.env.SOLARIS_PREFER_CACHE === 'true';

  if (mcVersion === '1.21.1' && !preferCache) {
    const repoRoot = path.resolve(__dirname, '..', '..');
    const jar = _pickJar(path.join(repoRoot, 'mod', 'build', 'libs'), mcVersion, false, channel)
             || _pickJar(path.join(repoRoot, 'mod', 'v1_21_1', 'build', 'libs'), mcVersion, false, channel)
             || _pickJar(path.join(repoRoot, 'mod', 'v1_21_1', 'build', 'devlibs'), mcVersion, true, channel);
    if (jar) {
      console.log('[clientModBoot] Forced 1.21.1 locally built JAR:', jar);
      return jar;
    }
  }
  try {
    const fs = require('fs');
    fs.appendFileSync(
      'c:/Users/ucark/Desktop/MineciXLauncher/launcher_debug.log',
      `[clientModBoot] preferCache: ${preferCache}, channel: ${channel}, mcVersion: ${mcVersion}, bridge: ${JSON.stringify(opts.bridge)}\n`
    );
  } catch (e) {}
  const { app } = require('electron');
  const isDev = app ? !app.isPackaged : true;

  if ((preferCache || !isDev) && gameDir) {
    const jar = _pickJar(path.join(gameDir, 'solaris-client-cache'), mcVersion, false, channel);
    if (jar) {
      console.log('[clientModBoot] Sunucudan indirilmiş JAR kullanılıyor (SOLARIS_PREFER_CACHE):', jar);
      return jar;
    }
  }

  if (isDev) {
    
    const repoRoot = path.resolve(__dirname, '..', '..');
    const jar2 = _pickJar(path.join(repoRoot, 'mod', 'build', 'libs'), mcVersion, false, channel);
    if (jar2) {
      console.log('[clientModBoot] Dev mod: Yerel mod/build/libs/ altındaki JAR kullanılıyor:', jar2);
      return jar2;
    }

    const sub = VERSION_TO_SUBPROJECT[mcVersion];
    if (sub) {
      const jar3 = _pickJar(path.join(repoRoot, 'mod', sub, 'build', 'libs'), mcVersion, false, channel)
                || _pickJar(path.join(repoRoot, 'mod', sub, 'build', 'devlibs'), mcVersion, true, channel);
      if (jar3) {
        console.log('[clientModBoot] Dev mod: Alt proje build altındaki JAR kullanılıyor:', jar3);
        return jar3;
      }
    }
  }

  if (gameDir) {
    const jar = _pickJar(path.join(gameDir, 'solaris-client-cache'), mcVersion, false, channel);
    if (jar) {
      console.log('[clientModBoot] Sunucudan indirilmiş JAR kullanılıyor:', jar);
      return jar;
    }
  }

  if (process.resourcesPath) {
    const jar = _pickJar(path.join(process.resourcesPath, 'solaris-client'), mcVersion, false, channel);
    if (jar) return jar;
  }

  if (!isDev) {
    
    const repoRoot = path.resolve(__dirname, '..', '..');
    const jar2 = _pickJar(path.join(repoRoot, 'mod', 'build', 'libs'), mcVersion, false, channel);
    if (jar2) return jar2;

    const sub = VERSION_TO_SUBPROJECT[mcVersion];
    if (sub) {
      const jar3 = _pickJar(path.join(repoRoot, 'mod', sub, 'build', 'libs'), mcVersion, false, channel)
                || _pickJar(path.join(repoRoot, 'mod', sub, 'build', 'devlibs'), mcVersion, true, channel);
      if (jar3) return jar3;
    }
  }

  return null;
}

function _makeB64Blob(opts) {
  const { secureStore, app, identity } = opts;
  let jwt = null;
  let refresh = null;
  try { jwt = secureStore?.get?.('auth.access') || null; } catch { jwt = null; }
  try { refresh = secureStore?.get?.('auth.refresh') || null; } catch { refresh = null; }
  if (!jwt) return null;

  const apiBase         = process.env.VITE_API_BASE || 'https://api.example.com/api/v1';
  const wsUrl           = process.env.VITE_WS_URL   || 'wss://api.example.com/ws';
  const launcherVersion = app?.getVersion?.() || '0.0.0';
  const debug           = String(process.env.OPEN_DEVTOOLS || '').toLowerCase() === 'true';

  const store = require('./store');
  
  const solarisSettings = store.get('solarisSettings') || {};
  const betaKeysList = Array.isArray(solarisSettings.betaKeys) ? solarisSettings.betaKeys : [];
  
  const profileMcVersion = opts.mcVersion || '';
  const matchingBetaKey = betaKeysList.find(
    (k) => Array.isArray(k.versions) && k.versions.includes(profileMcVersion)
  );
  const betaKey = matchingBetaKey ? matchingBetaKey.key : (store.get('settings.betaKey') || '');
  const betaBranch = betaKey ? 'beta' : (store.get('settings.betaBranch') || 'public');

  const blob = { jwt, refresh, apiBase, wsUrl, launcherVersion, debug, launcherPid: process.pid, betaBranch, betaKey };
  if (identity?.uuid)     blob.uuid     = String(identity.uuid);
  if (identity?.username) blob.username = String(identity.username);

  if (opts.bridge?.port && opts.bridge?.token) {
    blob.bridgeHost  = String(opts.bridge.host || '127.0.0.1');
    blob.bridgePort  = Number(opts.bridge.port);
    blob.bridgeToken = String(opts.bridge.token);
  }

  try {
    const parts = String(jwt).split('.');
    if (parts.length >= 2) {
      const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const claims = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
      if (claims.sub) blob.solarisUserId = String(claims.sub);
    }
  } catch {  }

  return Buffer.from(JSON.stringify(blob), 'utf8').toString('base64');
}

async function inject(opts = {}) {
  const result = { jarCopied: false, jvmArgs: [], reason: null, skipped: false, cleanup: null };
  try {
    if (!opts.gameDir) {
      result.reason = 'missing_game_dir';
      return result;
    }

    if (!opts.mcVersion) {
      result.skipped = true;
      result.reason  = 'mc_version_missing';
      return result;
    }

    const bundledJar = _findBundledJar(String(opts.mcVersion), opts.gameDir);
    if (!bundledJar) {
      result.skipped = true;
      result.reason  = `no_bundled_jar:${opts.mcVersion}`;
      return result;
    }

    let jarToInject = bundledJar;
    let cleanup = null;

    if (!isZipFile(bundledJar)) {
      console.log('[clientModBoot] Encrypted JAR detected. Decrypting...');
      const tempDir = path.join(opts.gameDir, 'temp_mods');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      const decryptedJar = path.join(tempDir, `decrypted_${path.basename(bundledJar)}`);
      try {
        decryptFile(bundledJar, decryptedJar);
        jarToInject = decryptedJar;
        cleanup = () => {
          try {
            if (fs.existsSync(decryptedJar)) {
              fs.rmSync(decryptedJar, { force: true });
              console.log('[clientModBoot] Cleaned up decrypted JAR:', decryptedJar);
            }
          } catch (e) {
            console.warn('[clientModBoot] Failed to cleanup decrypted JAR:', e.message);
          }
        };
        console.log('[clientModBoot] Decryption successful. Temporary JAR:', decryptedJar);
      } catch (err) {
        console.error('[clientModBoot] Decryption failed:', err.message);
        result.skipped = true;
        result.reason  = 'decryption_failed';
        return result;
      }
    }

    const is1211 = String(opts.mcVersion) === '1.21.1';
    const optionalBundled = is1211 ? [
      { id: 'waveycapes',  jar: _findWaveyCapesJar() },
      { id: 'sodium',      jar: _findSodiumJar() },
      { id: 'krypton',     jar: _findExtraOptimizationJar('krypton',     'krypton-0.2.8.jar') },
      { id: 'lithium',     jar: _findExtraOptimizationJar('lithium',     'lithium-fabric-0.15.3+mc1.21.1.jar') },
      { id: 'ferritecore', jar: _findExtraOptimizationJar('ferritecore', 'ferritecore-7.0.3-fabric.jar') },
    ] : [];

    const userModIds = _collectUserModIds(opts.gameDir);
    const injectedBundled = [];
    for (const { id, jar } of optionalBundled) {
      if (!jar) continue;
      if (userModIds.has(id)) {
        console.log(`[clientModBoot] Skipping bundled '${id}' — player already has it in mods/ (conflict guard).`);
        continue;
      }
      injectedBundled.push(jar);
    }

    const addModsPaths = [jarToInject, ...injectedBundled].filter(Boolean).join(path.delimiter);
    result.jvmArgs.push(`-Dfabric.addMods=${addModsPaths}`);
    result.cleanup = cleanup;

    result.jvmArgs.push(`-Dsolaris.gameDir=${opts.gameDir}`);

    const b64 = _makeB64Blob(opts);
    if (b64) {
      result.jvmArgs.push(`-Dsolaris.boot=${b64}`);
      result.reason = 'injected';
    } else {
      result.reason = 'injected_no_jwt';
    }

    return result;
  } catch (err) {
    result.reason = `error:${err.message}`;
    return result;
  }
}

module.exports = { inject };
