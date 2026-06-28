'use strict';

const path = require('path');
const fs   = require('fs');
const os   = require('os');
const { spawn } = require('child_process');
const crypto = require('crypto');
const { app } = require('electron');
const axios = require('axios');

const SERVERS_ROOT = path.join(app.getPath('appData'), 'SolarisLauncher', 'servers');
const INDEX_PATH   = path.join(SERVERS_ROOT, 'index.json');
const LOG_RING_MAX = 600;

const USER_AGENT = 'SolarisLauncher/2.0 (+https://example.com)';
const MC_VERSION_DEFAULT = '1.21.1';

const ENGINES = {
  vanilla: { label: 'Vanilla',   folder: null,      port: 25565 },
  paper:   { label: 'Paper',     folder: 'plugins', port: 25565 },
  spigot:  { label: 'Spigot',    folder: 'plugins', port: 25565 },
  bukkit:  { label: 'Bukkit',    folder: 'plugins', port: 25565 },
  fabric:  { label: 'Fabric',    folder: 'mods',    port: 25565 },
  forge:   { label: 'Forge',     folder: 'mods',    port: 25565 },
  quilt:   { label: 'Quilt',     folder: 'mods',    port: 25565 },
};

const running = new Map(); 

function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function readJsonSafe(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}
function writeJson(p, value) {
  ensureDir(path.dirname(p));
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

function loadIndex() {
  ensureDir(SERVERS_ROOT);
  const idx = readJsonSafe(INDEX_PATH, []);
  return Array.isArray(idx) ? idx : [];
}
function saveIndex(list) { writeJson(INDEX_PATH, list); }

function serverDir(id)      { return path.join(SERVERS_ROOT, id); }
function serverMeta(id)     { return readJsonSafe(path.join(serverDir(id), 'solaris-server.json'), null); }
function writeServerMeta(id, meta) { writeJson(path.join(serverDir(id), 'solaris-server.json'), meta); }

function allocateLocalPort() {
  const used = new Set();
  for (const s of loadIndex()) used.add(s.localPort);
  for (let p = 25565; p < 25700; p++) {
    if (!used.has(p)) return p;
  }
  
  return 25700 + Math.floor(Math.random() * 200);
}

async function downloadFile(url, dest, onProgress) {
  ensureDir(path.dirname(dest));
  const tmp = dest + '.part';
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: 180000,
    headers: { 'User-Agent': USER_AGENT },
  });
  const total = parseInt(res.headers['content-length'] || '0', 10);
  let received = 0;
  let lastEmit = 0;
  await new Promise((resolve, reject) => {
    const w = fs.createWriteStream(tmp);
    res.data.on('data', (c) => {
      received += c.length;
      const now = Date.now();
      if (typeof onProgress === 'function' && now - lastEmit >= 150) {
        lastEmit = now;
        onProgress({ received, total, percent: total ? (received / total) * 100 : 0 });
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

async function resolveVanillaJar(mcVersion) {
  const manifest = (await axios.get(
    'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json',
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  )).data;
  const entry = (manifest.versions || []).find((v) => v.id === mcVersion);
  if (!entry) throw new Error(`Vanilla version not found: ${mcVersion}`);
  const meta = (await axios.get(entry.url, { timeout: 15000, headers: { 'User-Agent': USER_AGENT } })).data;
  const url = meta?.downloads?.server?.url;
  if (!url) throw new Error('NO_VANILLA_SERVER_URL');
  return url;
}

async function resolvePaperJar(mcVersion) {
  
  const buildsRes = await axios.get(
    `https://api.papermc.io/v2/projects/paper/versions/${encodeURIComponent(mcVersion)}/builds`,
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  );
  const builds = buildsRes.data?.builds || [];
  if (!builds.length) throw new Error(`Paper has no builds for ${mcVersion}`);
  const latest = builds[builds.length - 1];
  const file = latest.downloads?.application?.name;
  if (!file) throw new Error('NO_PAPER_BUILD');
  return `https://api.papermc.io/v2/projects/paper/versions/${encodeURIComponent(mcVersion)}/builds/${latest.build}/downloads/${encodeURIComponent(file)}`;
}

async function resolveFabricServerJar(mcVersion) {
  
  const loaderRes = await axios.get(
    `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}`,
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  );
  const list = loaderRes.data || [];
  if (!list.length) throw new Error(`Fabric loader missing for ${mcVersion}`);
  const loaderVer = list[0]?.loader?.version;
  const installerRes = await axios.get(
    'https://meta.fabricmc.net/v2/versions/installer',
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  );
  const installerVer = installerRes.data?.[0]?.version;
  if (!loaderVer || !installerVer) throw new Error('NO_FABRIC_META');
  return `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVer)}/${encodeURIComponent(installerVer)}/server/jar`;
}

async function resolveQuiltServerJar(mcVersion) {
  
  const loaderRes = await axios.get(
    `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}`,
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  );
  const loaderVer = loaderRes.data?.[0]?.loader?.version;
  const installerRes = await axios.get(
    'https://meta.quiltmc.org/v3/versions/installer',
    { timeout: 15000, headers: { 'User-Agent': USER_AGENT } }
  );
  const installerVer = installerRes.data?.[0]?.version;
  if (!loaderVer || !installerVer) throw new Error('NO_QUILT_META');
  return `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVer)}/${encodeURIComponent(installerVer)}/server/jar`;
}

async function resolveForgeJar() {

  throw new Error('FORGE_NOT_IMPLEMENTED');
}

async function resolveBukkitOrSpigotJar() {
  throw new Error('SPIGOT_REQUIRES_BUILDTOOLS');
}

const RESOLVERS = {
  vanilla: resolveVanillaJar,
  paper:   resolvePaperJar,
  fabric:  resolveFabricServerJar,
  quilt:   resolveQuiltServerJar,
  forge:   resolveForgeJar,
  spigot:  resolveBukkitOrSpigotJar,
  bukkit:  resolveBukkitOrSpigotJar,
};

function defaultServerProperties({
  name, motd: motdInput, port, publicFacing, visibility, password, maxPlayers, onlineMode,
  gamemode, difficulty, pvp, allowFlight, enableCommandBlock,
  viewDistance, simulationDistance, spawnProtection,
  levelSeed, levelType, spawnAnimals, spawnMonsters, spawnNpcs, allowNether,
}) {
  const motdText = (motdInput ?? name)?.slice(0, 56) || 'Solaris Yerel Sunucu';
  
  const isPublic = visibility != null ? visibility === 'public' : !!publicFacing;
  return [
    '# Auto-generated by Solaris Launcher — re-edit any time.',
    `motd=${motdText.replace(/[\r\n=]/g, ' ')}`,

    `server-port=${port}`,
    `query.port=${port}`,
    `rcon.port=${port + 10}`,
    `max-players=${maxPlayers || 20}`,
    `online-mode=${onlineMode ? 'true' : 'false'}`,
    `white-list=${isPublic ? 'false' : 'true'}`,
    `enforce-whitelist=${isPublic ? 'false' : 'true'}`,
    'enable-rcon=false',
    `spawn-protection=${spawnProtection ?? 2}`,
    `view-distance=${viewDistance ?? 10}`,
    `simulation-distance=${simulationDistance ?? 10}`,
    `difficulty=${difficulty || 'normal'}`,
    `gamemode=${gamemode || 'survival'}`,
    `pvp=${pvp != null ? pvp : true}`,
    `allow-flight=${allowFlight ?? false}`,
    `enable-command-block=${enableCommandBlock ?? false}`,
    `spawn-animals=${spawnAnimals != null ? spawnAnimals : true}`,
    `spawn-monsters=${spawnMonsters != null ? spawnMonsters : true}`,
    `spawn-npcs=${spawnNpcs != null ? spawnNpcs : true}`,
    `allow-nether=${allowNether != null ? allowNether : true}`,
    'level-name=world',
    `level-type=${levelType || 'minecraft:default'}`,
    `level-seed=${levelSeed || password || ''}`,
    '',
  ].join('\n');
}

function writeServerProperties(dir, cfg) {
  fs.writeFileSync(path.join(dir, 'server.properties'), defaultServerProperties(cfg), 'utf8');
}
function writeEula(dir) {
  fs.writeFileSync(path.join(dir, 'eula.txt'),
    `# Auto-accepted by Solaris Launcher — host explicitly confirmed acceptance of\n# the Minecraft EULA (https://aka.ms/MinecraftEULA) during server creation.\neula=true\n`,
    'utf8');
}

function bundledJavaPath() {
  
  const exe = process.platform === 'win32' ? 'java.exe' : 'java';
  return path.join(app.getPath('appData'), 'SolarisLauncher', 'runtime', 'jre21', 'bin', exe);
}

function listServers() {
  return loadIndex().map((s) => {
    const m = serverMeta(s.id) || {};
    const r = running.get(s.id);
    return { ...s, ...m, status: r?.status || 'stopped' };
  });
}

function getServer(id) {
  const item = loadIndex().find((s) => s.id === id);
  if (!item) return null;
  const m = serverMeta(id) || {};
  const r = running.get(id);
  return { ...item, ...m, status: r?.status || 'stopped' };
}

async function createServer(cfg, onProgress) {
  const {
    name, engine = 'vanilla', mcVersion = MC_VERSION_DEFAULT,
    ramGb = 4, publicFacing = true, visibility = 'public', password = '',
    autoStart = false, onlineMode = false, maxPlayers = 20,
  } = cfg || {};
  if (!name || !name.trim()) throw new Error('NAME_REQUIRED');
  if (!ENGINES[engine]) throw new Error('UNKNOWN_ENGINE');

  const id = `srv_${crypto.randomBytes(5).toString('hex')}`;
  const dir = serverDir(id);
  ensureDir(dir);
  const localPort = allocateLocalPort();

  const { downloadBundledJRE, JRE_BIN } = require('./launcher');
  if (!fs.existsSync(JRE_BIN)) {
    if (typeof onProgress === 'function') onProgress({ step: 'java:download', message: 'Java 21 indiriliyor…', percent: 0 });
    await downloadBundledJRE((p) => {
      if (typeof onProgress === 'function') {
        onProgress({ step: 'java:download', message: p.message || 'Java 21 indiriliyor…', percent: Math.round((p.percent || 0) * 0.25) });
      }
    });
  }

  if (typeof onProgress === 'function') onProgress({ step: 'jar:resolve', message: 'Sunucu jar adresi çözülüyor…' });
  const jarUrl = await RESOLVERS[engine](mcVersion);
  const jarPath = path.join(dir, 'server.jar');
  if (typeof onProgress === 'function') onProgress({ step: 'jar:download', message: 'Sunucu jar indiriliyor…', percent: 0 });
  await downloadFile(jarUrl, jarPath, (p) => {
    if (typeof onProgress === 'function') {
      onProgress({ step: 'jar:download', message: 'Sunucu jar indiriliyor…', percent: p.percent });
    }
  });

  const sub = ENGINES[engine].folder;
  if (sub) ensureDir(path.join(dir, sub));

  writeEula(dir);
  writeServerProperties(dir, { name, port: localPort, publicFacing, visibility, password, maxPlayers, onlineMode });

  const meta = {
    id, name: name.trim(), engine, mcVersion,
    ramGb: Math.max(1, Math.min(32, Math.round(Number(ramGb) || 4))),
    publicFacing: visibility === 'public',
    visibility,
    password: password ? String(password).slice(0, 64) : '',
    autoStart: !!autoStart,
    onlineMode: !!onlineMode,
    maxPlayers,
    requiredMods: [],            
    tunnel: null,                 
    createdAt: new Date().toISOString(),
  };
  writeServerMeta(id, meta);

  const idx = loadIndex();
  idx.push({ id, name: meta.name, engine, mcVersion, localPort, createdAt: meta.createdAt });
  saveIndex(idx);

  if (typeof onProgress === 'function') onProgress({ step: 'done', message: 'Sunucu hazır.', percent: 100 });
  return { ...getServer(id), localPort };
}

function deleteServer(id) {
  
  const r = running.get(id);
  if (r && r.proc) return { success: false, error: 'RUNNING' };

  const dir = serverDir(id);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const idx = loadIndex().filter((s) => s.id !== id);
  saveIndex(idx);
  return { success: true };
}

function updateServer(id, patch) {
  const meta = serverMeta(id);
  if (!meta) return null;
  const next = { ...meta, ...patch };
  const idx = loadIndex();
  const item = idx.find((s) => s.id === id);
  if (item) {
    if (patch.name) item.name = patch.name;
    saveIndex(idx);
  }
  writeServerProperties(serverDir(id), {
    name: next.name,
    motd: next.motd,
    port: item?.localPort || 25565,
    publicFacing: next.publicFacing,
    visibility: next.visibility,
    password: next.password || '',
    maxPlayers: next.maxPlayers,
    onlineMode: next.onlineMode,
    gamemode: next.gamemode,
    difficulty: next.difficulty,
    pvp: next.pvp,
    allowFlight: next.allowFlight,
    enableCommandBlock: next.enableCommandBlock,
    viewDistance: next.viewDistance,
    simulationDistance: next.simulationDistance,
    spawnProtection: next.spawnProtection,
    levelSeed: next.levelSeed,
    levelType: next.levelType,
    spawnAnimals: next.spawnAnimals,
    spawnMonsters: next.spawnMonsters,
    spawnNpcs: next.spawnNpcs,
    allowNether: next.allowNether,
  });
  writeServerMeta(id, next);
  return getServer(id);
}

function attachTunnel(id, tunnel) {
  const meta = serverMeta(id);
  if (!meta) return null;
  meta.tunnel = tunnel || null;
  writeServerMeta(id, meta);
  return getServer(id);
}

function setRequiredMods(id, mods) {
  const meta = serverMeta(id);
  if (!meta) return null;
  meta.requiredMods = Array.isArray(mods) ? mods.slice(0, 200) : [];
  writeServerMeta(id, meta);
  return getServer(id);
}

function pushLogLine(id, line, channel = 'out') {
  const r = running.get(id);
  if (!r) return;
  const entry = { ts: Date.now(), channel, line };
  r.logRing.push(entry);
  if (r.logRing.length > LOG_RING_MAX) r.logRing.shift();
  if (typeof r.broadcast === 'function') r.broadcast(entry);
}

function broadcaster(emit) {
  return (entry) => { try { emit(entry); } catch {} };
}

async function startServer(id, emit) {
  if (running.has(id) && running.get(id).proc) return { success: false, error: 'ALREADY_RUNNING' };
  const item = loadIndex().find((s) => s.id === id);
  const meta = serverMeta(id);
  if (!item || !meta) return { success: false, error: 'NOT_FOUND' };

  const dir = serverDir(id);
  const jarPath = path.join(dir, 'server.jar');
  if (!fs.existsSync(jarPath)) return { success: false, error: 'JAR_MISSING' };

  const java = bundledJavaPath();
  if (!fs.existsSync(java)) {

    const sysEmit = typeof emit === 'function'
      ? (line) => emit({ ts: Date.now(), channel: 'sys', line })
      : () => {};

    sysEmit('[Solaris] Java 21 bulunamadı, indiriliyor…');
    try {
      const { downloadBundledJRE } = require('./launcher');
      await downloadBundledJRE((p) => {
        sysEmit(`[Solaris] Java: ${p.message || ''} (${Math.round(p.percent || 0)}%)`);
      });
      sysEmit('[Solaris] Java 21 kuruldu ✓');
    } catch (err) {
      sysEmit(`[Solaris] Java indirme hatası: ${err.message}`);
      return { success: false, error: 'JAVA_DOWNLOAD_FAILED', message: err.message };
    }
  }
  const ramMb = Math.round((meta.ramGb || 4) * 1024);
  const args = [
    `-Xms${Math.max(512, Math.floor(ramMb / 2))}M`,
    `-Xmx${ramMb}M`,
    '-XX:+UseG1GC',
    '-XX:+ParallelRefProcEnabled',
    '-XX:MaxGCPauseMillis=200',
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:+DisableExplicitGC',
    '-XX:+AlwaysPreTouch',
    '-jar', 'server.jar',
    'nogui',
  ];

  let proc;
  try {
    proc = spawn(java, args, { cwd: dir, windowsHide: true });
  } catch (err) {
    return { success: false, error: err.message };
  }

  const state = {
    proc,
    logRing: [],
    status: 'starting',
    broadcast: broadcaster(emit),
    startedAt: Date.now(),
  };
  running.set(id, state);

  let stdoutBuf = '';
  let stderrBuf = '';
  const flush = (buf, channel) => {
    const lines = buf.split(/\r?\n/);
    const tail = lines.pop();
    for (const line of lines) {
      if (line.length) pushLogLine(id, line, channel);

      if (state.status === 'starting' && /]:\s*Done \(\d+(?:\.\d+)?s\)!/.test(line)) {
        state.status = 'running';
        pushLogLine(id, '[Solaris] Sunucu hazır.', 'sys');
      }
    }
    return tail;
  };
  proc.stdout.on('data', (d) => { stdoutBuf = flush(stdoutBuf + d.toString('utf8'), 'out'); });
  proc.stderr.on('data', (d) => { stderrBuf = flush(stderrBuf + d.toString('utf8'), 'err'); });

  proc.on('error', (err) => {
    pushLogLine(id, `[Solaris] Başlatma hatası: ${err.message}`, 'sys');
    const cur = running.get(id);
    if (cur) {
      cur.status = 'stopped';
      cur.proc = null;
      try { cur.broadcast?.({ ts: Date.now(), channel: 'sys', line: '__exit__', code: -1 }); } catch {}
      cur.exitCode = -1;
    }
  });

  proc.on('exit', (code, signal) => {
    pushLogLine(id, `[Solaris] Süreç sonlandı (code=${code} signal=${signal || '-'})`, 'sys');
    const cur = running.get(id);
    if (cur) {
      cur.status = 'stopped';
      cur.proc = null;
      
      try { cur.broadcast?.({ ts: Date.now(), channel: 'sys', line: '__exit__', code }); } catch {}
      
      cur.proc = null;
      cur.exitCode = code;
    }
  });

  pushLogLine(id, `[Solaris] Sunucu başlatılıyor (${meta.engine} ${meta.mcVersion}, ${ramMb}MB)…`, 'sys');
  return { success: true };
}

function sendCommand(id, cmd) {
  const r = running.get(id);
  if (!r || !r.proc || !r.proc.stdin || !r.proc.stdin.writable) return { success: false, error: 'NOT_RUNNING' };
  const line = String(cmd || '').replace(/[\r\n]/g, '');
  if (!line) return { success: false, error: 'EMPTY' };
  try {
    r.proc.stdin.write(line + os.EOL);
    pushLogLine(id, `> ${line}`, 'in');
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

async function stopServer(id, { force = false } = {}) {
  const r = running.get(id);
  if (!r || !r.proc) return { success: true, alreadyStopped: true };
  try {
    if (!force) {
      r.proc.stdin.write(`stop${os.EOL}`);
      
      await new Promise((resolve) => {
        const t = setTimeout(() => resolve(), 12000);
        r.proc.once('exit', () => { clearTimeout(t); resolve(); });
      });
      if (r.proc && !r.proc.killed) r.proc.kill('SIGKILL');
    } else {
      r.proc.kill('SIGKILL');
    }
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

function getRecentLog(id) {
  const r = running.get(id);
  return r?.logRing ? [...r.logRing] : [];
}

function localPortFor(id) {
  const item = loadIndex().find((s) => s.id === id);
  return item?.localPort || 25565;
}

const { nativeImage } = require('electron');

function setServerIcon(id, filePath) {
  const dir = serverDir(id);
  if (!fs.existsSync(dir)) throw new Error('SERVER_NOT_FOUND');
  const img = nativeImage.createFromPath(filePath);
  if (img.isEmpty()) throw new Error('INVALID_IMAGE');
  const resized = img.resize({ width: 64, height: 64, quality: 'best' });
  fs.writeFileSync(path.join(dir, 'server-icon.png'), resized.toPNG());
  return { success: true };
}

function getServerIconUrl(id) {
  const iconPath = path.join(serverDir(id), 'server-icon.png');
  if (!fs.existsSync(iconPath)) return null;
  const buf = fs.readFileSync(iconPath);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

module.exports = {
  ENGINES,
  listServers,
  getServer,
  createServer,
  deleteServer,
  updateServer,
  attachTunnel,
  setRequiredMods,
  startServer,
  stopServer,
  sendCommand,
  getRecentLog,
  localPortFor,
  SERVERS_ROOT,
  serverDir,
  setServerIcon,
  getServerIconUrl,
};
