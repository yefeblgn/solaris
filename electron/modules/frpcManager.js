'use strict';

const path = require('path');
const fs   = require('fs');
const os   = require('os');
const https = require('https');
const { spawn } = require('child_process');
const { app } = require('electron');

const TUNNELS_DIR = path.join(app.getPath('appData'), 'SolarisLauncher', 'tunnels');
const FRPC_CACHE_DIR = path.join(app.getPath('appData'), 'SolarisLauncher', 'frpc');

const running = new Map(); 

function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }

function isDev() {
  return process.env.NODE_ENV === 'development' || !!process.env.VITE_DEV_SERVER_URL;
}

function frpcBinaryPath() {
  const platDir = process.platform === 'win32' ? 'win'
                : process.platform === 'darwin' ? 'mac'
                : 'linux';
  const exe = process.platform === 'win32' ? 'solaris-tunnel.exe' : 'solaris-tunnel';
  const legacyExe = process.platform === 'win32' ? 'frpc.exe' : 'frpc';
  const candidates = isDev()
    ? [
        path.join(__dirname, '..', '..', 'resources', 'frpc', platDir, exe),
        path.join(FRPC_CACHE_DIR, exe),
        path.join(__dirname, '..', '..', 'resources', 'frpc', platDir, legacyExe),
        path.join(FRPC_CACHE_DIR, legacyExe),
      ]
    : [
        path.join(process.resourcesPath, 'frpc', platDir, exe),
        path.join(process.resourcesPath, 'frpc', exe),
        path.join(FRPC_CACHE_DIR, exe),
        path.join(process.resourcesPath, 'frpc', platDir, legacyExe),
        path.join(process.resourcesPath, 'frpc', legacyExe),
        path.join(FRPC_CACHE_DIR, legacyExe),
      ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

function isAvailable() {
  return !!frpcBinaryPath();
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'BLGNLauncher/2.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return httpsGet(res.headers.location).then(resolve).catch(reject);
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}

function httpsGetStream(url, dest, onProgress) {
  return new Promise((resolve, reject) => {
    const follow = (u) => {
      https.get(u, { headers: { 'User-Agent': 'BLGNLauncher/2.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return follow(res.headers.location);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode} for ${u}`));
        }
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let received = 0;
        const tmp = dest + '.part';
        const w = fs.createWriteStream(tmp);
        res.on('data', (c) => {
          received += c.length;
          onProgress?.({ received, total, percent: total ? (received / total) * 100 : 0 });
        });
        res.pipe(w);
        w.on('finish', () => { fs.renameSync(tmp, dest); resolve(); });
        w.on('error', reject);
        res.on('error', reject);
      }).on('error', reject);
    };
    follow(url);
  });
}

async function extractTarGz(buffer, exe, destDir) {
  
  const zlib = require('zlib');
  const gunzip = zlib.gunzipSync(buffer);

  let offset = 0;
  while (offset + 512 <= gunzip.length) {
    const header = gunzip.slice(offset, offset + 512);
    const nameRaw = header.slice(0, 100).toString('utf8').replace(/\0.*$/, '');
    if (!nameRaw) break;
    const sizeOctal = header.slice(124, 136).toString('utf8').replace(/\0.*$/, '').trim();
    const size = parseInt(sizeOctal, 8) || 0;
    const dataStart = offset + 512;
    const dataEnd   = dataStart + size;
    const baseName  = path.basename(nameRaw);
    if (baseName === exe) {
      const dest = path.join(destDir, exe);
      fs.writeFileSync(dest, gunzip.slice(dataStart, dataEnd));
      if (process.platform !== 'win32') fs.chmodSync(dest, 0o755);
      return dest;
    }
    
    offset = dataEnd + (512 - (size % 512)) % 512;
  }
  throw new Error(`${exe} not found inside archive`);
}

async function extractZip(buffer, exe, destDir) {
  
  const sig = 0x06054b50;
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0; i--) {
    if (buffer.readUInt32LE(i) === sig) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Invalid ZIP');
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const cdCount  = buffer.readUInt16LE(eocd + 8);
  let pos = cdOffset;
  for (let i = 0; i < cdCount; i++) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const fnLen   = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const cmtLen  = buffer.readUInt16LE(pos + 32);
    const localOff = buffer.readUInt32LE(pos + 42);
    const name = buffer.slice(pos + 46, pos + 46 + fnLen).toString('utf8');
    pos += 46 + fnLen + extraLen + cmtLen;
    if (path.basename(name) !== exe) continue;
    
    const lhFnLen    = buffer.readUInt16LE(localOff + 26);
    const lhExtraLen = buffer.readUInt16LE(localOff + 28);
    const compSize   = buffer.readUInt32LE(localOff + 18);
    const uncomp     = buffer.readUInt32LE(localOff + 22);
    const method     = buffer.readUInt16LE(localOff + 8);
    const dataStart  = localOff + 30 + lhFnLen + lhExtraLen;
    let data = buffer.slice(dataStart, dataStart + compSize);
    if (method === 8) {
      const zlib = require('zlib');
      data = zlib.inflateRawSync(data);
    }
    const dest = path.join(destDir, exe);
    fs.writeFileSync(dest, data);
    if (process.platform !== 'win32') fs.chmodSync(dest, 0o755);
    return dest;
  }
  throw new Error(`${exe} not found inside ZIP`);
}

const S3_BASE = 'https://animecixgames.s3.eu-north-1.amazonaws.com/frpc';

function unblockFile(filePath) {
  if (process.platform !== 'win32') return;
  
  try { fs.unlinkSync(filePath + ':Zone.Identifier'); } catch {}
  
  try {
    require('child_process').execFileSync('powershell', [
      '-NonInteractive', '-NoProfile', '-Command',
      `Unblock-File -Path '${filePath}'`,
    ], { stdio: 'ignore', timeout: 5000 });
  } catch {}
}

function psQuote(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

function frpcCandidateDirs() {
  const dirs = [FRPC_CACHE_DIR];
  
  const bundles = [
    path.join(__dirname, '..', '..', 'resources', 'frpc'),
    process.resourcesPath ? path.join(process.resourcesPath, 'frpc') : null,
  ].filter(Boolean);
  for (const b of bundles) {
    dirs.push(b, path.join(b, 'win'), path.join(b, 'mac'), path.join(b, 'linux'));
  }

  dirs.push(path.join(app.getPath('appData'), 'SolarisLauncher'));
  return [...new Set(dirs)];
}

async function ensureDefenderExclusions({ force = false } = {}) {
  if (process.platform !== 'win32') return { skipped: true };
  ensureDir(FRPC_CACHE_DIR);
  const flagFile = path.join(FRPC_CACHE_DIR, '.defender-exclusion-added');
  if (!force && fs.existsSync(flagFile)) return { alreadyAdded: true };

  const dirs = frpcCandidateDirs();
  const procs = [
    'frpc.exe',
    'solaris-tunnel.exe',
    path.join(FRPC_CACHE_DIR, 'frpc.exe'),
    path.join(FRPC_CACHE_DIR, 'solaris-tunnel.exe')
  ];

  const psLines = ['$ErrorActionPreference = "SilentlyContinue"'];
  for (const d of dirs)  psLines.push(`Add-MpPreference -ExclusionPath ${psQuote(d)}`);
  for (const p of procs) psLines.push(`Add-MpPreference -ExclusionProcess ${psQuote(p)}`);
  
  const okMarker = path.join(FRPC_CACHE_DIR, '.defender-ok');
  try { fs.unlinkSync(okMarker); } catch {}
  psLines.push(`Set-Content -Path ${psQuote(okMarker)} -Value "ok" -Force`);

  const scriptPath = path.join(os.tmpdir(), `solaris-wd-${Date.now()}.ps1`);
  fs.writeFileSync(scriptPath, psLines.join('\r\n'), 'utf8');

  try {
    require('child_process').execFileSync('powershell', [
      '-NonInteractive', '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
      `Start-Process powershell -Verb RunAs -WindowStyle Hidden -Wait -ArgumentList ` +
        `'-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',${psQuote(scriptPath)}`,
    ], { timeout: 30000, stdio: 'ignore' });

    const applied = fs.existsSync(okMarker);
    if (applied) fs.writeFileSync(flagFile, new Date().toISOString(), 'utf8');
    return applied ? { success: true } : { success: false, error: 'UAC_DECLINED_OR_FAILED' };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    try { fs.unlinkSync(scriptPath); } catch {}
  }
}

async function addDefenderExclusion() {
  return ensureDefenderExclusions();
}

async function downloadFrpc(onProgress) {
  const exe = process.platform === 'win32' ? 'solaris-tunnel.exe' : 'solaris-tunnel';
  const destPath = path.join(FRPC_CACHE_DIR, exe);

  if (fs.existsSync(destPath)) {
    unblockFile(destPath);
    return destPath;
  }
  ensureDir(FRPC_CACHE_DIR);

  onProgress?.('Windows Defender izni isteniyor…', 2);
  await ensureDefenderExclusions().catch(() => {});

  const binUrl  = `${S3_BASE}/frpc.exe`;
  const tomlUrl = `${S3_BASE}/frpc.toml`;

  onProgress?.('frpc indiriliyor…', 5);
  await httpsGetStream(binUrl, destPath, ({ percent }) => {
    onProgress?.('frpc indiriliyor…', Math.round(5 + percent * 0.85));
  });

  unblockFile(destPath);

  if (!fs.existsSync(destPath)) {
    
    await ensureDefenderExclusions({ force: true }).catch(() => {});
    const err = new Error(
      'Tünel bileşeni (solaris-tunnel.exe), Windows Defender tarafından silindi (SL-4003). ' +
      'Defender istisnası eklenemedi veya onaylanmadı. Lütfen UAC isteğini onaylayıp tekrar deneyin.');
    err.code = 'SL-4003';
    throw err;
  }

  const tomlDest = path.join(FRPC_CACHE_DIR, 'frpc.toml.template');
  try {
    await httpsGetStream(tomlUrl, tomlDest, () => {});
    unblockFile(tomlDest);
  } catch {  }

  if (process.platform !== 'win32') {
    try { fs.chmodSync(destPath, 0o755); } catch {}
  }

  onProgress?.('Tamamlandı', 100);
  return destPath;
}

function renderToml({ serverAddr, serverPort, token, subdomain, localPort, remotePort, serverId }) {
  const lines = [
    `serverAddr = "${serverAddr}"`,
    `serverPort = ${serverPort}`,
    '',
    '[log]',
    'level = "info"',
    '',
  ];
  if (token) {
    lines.push('[auth]');
    lines.push('method = "token"');
    lines.push(`token = "${token}"`);
    lines.push('');
  }
  lines.push('[[proxies]]');
  lines.push(`name = "mc-${serverId}"`);
  lines.push('type = "tcp"');
  lines.push('localIP = "127.0.0.1"');
  lines.push(`localPort = ${localPort}`);
  lines.push(`remotePort = ${remotePort}`);
  lines.push('[proxies.transport]');
  lines.push('useEncryption = true');
  lines.push('useCompression = false');
  if (subdomain) lines.push(`# Public: ${subdomain}.<host>:${remotePort}`);
  return lines.join(os.EOL);
}

function configPathFor(serverId) {
  ensureDir(TUNNELS_DIR);
  return path.join(TUNNELS_DIR, `${serverId}.toml`);
}

async function startTunnel({ serverId, tunnel, localPort }, emit) {
  if (!tunnel) return { success: false, error: 'NO_TUNNEL' };
  if (running.has(serverId)) {
    
    const stale = running.get(serverId);
    try { stale?.proc?.kill(); } catch {}
    running.delete(serverId);
  }
  let bin = frpcBinaryPath();
  if (!bin) {

    try {
      await ensureDefenderExclusions({ force: true });
      bin = await downloadFrpc();
    } catch (e) {
      return {
        success: false,
        error: 'FRPC_BINARY_MISSING',
        code: e?.code || 'SL-4002',
        needsDownload: true,
        message:
          'Tünel istemcisi (solaris-tunnel.exe) bulunamadı ve indirilemedi (SL-4002). Windows ' +
          'Defender silmiş olabilir; istisnayı onaylayıp tekrar deneyin.',
      };
    }
  }

  const configPath = configPathFor(serverId);
  
  const oldIni = configPath.replace(/\.toml$/, '.ini');
  try { if (fs.existsSync(oldIni)) fs.unlinkSync(oldIni); } catch {}

  const toml = renderToml({
    serverAddr:  tunnel.frp_server_addr || tunnel.frpServerAddr,
    serverPort:  tunnel.frp_server_port || tunnel.frpServerPort || 7000,
    token:       tunnel.frp_token || tunnel.frpToken || '',
    subdomain:   tunnel.subdomain,
    localPort,
    remotePort:  tunnel.public_port || tunnel.publicPort,
    serverId,
  });
  fs.writeFileSync(configPath, toml, 'utf8');

  let proc;
  try {
    proc = spawn(bin, ['-c', configPath], { windowsHide: true });
  } catch (err) {
    return { success: false, error: err.message };
  }

  const state = { proc, configPath, tunnel, startedAt: Date.now() };
  running.set(serverId, state);

  const ship = (line, channel) => {
    if (!line) return;
    try { emit?.({ ts: Date.now(), channel, line }); } catch {}
  };
  let outBuf = '', errBuf = '';
  proc.stdout.on('data', (d) => {
    outBuf += d.toString('utf8');
    const parts = outBuf.split(/\r?\n/); outBuf = parts.pop();
    for (const l of parts) ship(`[frpc] ${l}`, 'out');
  });
  proc.stderr.on('data', (d) => {
    errBuf += d.toString('utf8');
    const parts = errBuf.split(/\r?\n/); errBuf = parts.pop();
    for (const l of parts) ship(`[frpc:err] ${l}`, 'err');
  });
  proc.on('error', (err) => {
    ship(`[frpc] başlatma hatası: ${err.message}`, 'sys');
    running.delete(serverId);
  });
  proc.on('exit', (code) => {
    ship(`[frpc] tunnel exited (code=${code})`, 'sys');
    running.delete(serverId);
  });

  return { success: true, configPath };
}

async function stopTunnel(serverId) {
  const r = running.get(serverId);
  if (!r) return { success: true, alreadyStopped: true };
  try {
    if (process.platform === 'win32') {
      r.proc.kill();
    } else {
      r.proc.kill('SIGTERM');
      
      setTimeout(() => { try { r.proc?.kill('SIGKILL'); } catch {} }, 5000);
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    running.delete(serverId);
  }
}

function tunnelStatus(serverId) {
  const r = running.get(serverId);
  if (!r) return { running: false };
  return {
    running: true,
    tunnel: r.tunnel,
    startedAt: r.startedAt,
    pid: r.proc?.pid || null,
  };
}

const TR_MAP = {
  ğ:'g', ş:'s', ç:'c', ı:'i', ö:'o', ü:'u',
  İ:'i', Ğ:'g', Ş:'s', Ç:'c', Ö:'o', Ü:'u',
};

function sanitizeSubdomain(name) {
  return (String(name || ''))
    .replace(/[ğşçıöüİĞŞÇÖÜ]/g, (c) => TR_MAP[c] || c)
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 32) || 'sunucu';
}

module.exports = {
  isAvailable,
  frpcBinaryPath,
  downloadFrpc,
  ensureDefenderExclusions,
  addDefenderExclusion,
  startTunnel,
  stopTunnel,
  tunnelStatus,
  sanitizeSubdomain,
};
