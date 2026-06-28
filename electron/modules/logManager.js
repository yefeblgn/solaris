'use strict';

const { BrowserWindow, ipcMain, clipboard, shell, app } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const os = require('os');

let logHistory = [];
let terminalWindow = null;

const GAME_DIR = path.join(app.getPath('appData'), 'SolarisLauncher');
const CRASH_DIR = path.join(GAME_DIR, 'crash-reports');

function addLog(message) {
  if (typeof message !== 'string') return;

  const lines = message.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim() && lines.length > 1) continue;
    const timestamp = new Date().toLocaleTimeString('tr-TR');
    const logEntry = { timestamp, message: line };
    logHistory.push(logEntry);
    
    if (logHistory.length > 2000) {
      logHistory.shift();
    }
    
    if (terminalWindow && !terminalWindow.isDestroyed()) {
      terminalWindow.webContents.send('terminal:log', logEntry);
    }
  }
}

function getLogs() {
  return logHistory;
}

function clearLogs() {
  logHistory = [];
  if (terminalWindow && !terminalWindow.isDestroyed()) {
    terminalWindow.webContents.send('terminal:clear');
  }
}

function getLatestCrashReport() {
  if (!fs.existsSync(CRASH_DIR)) return null;
  try {
    const files = fs.readdirSync(CRASH_DIR).filter(f => f.endsWith('.txt'));
    if (files.length === 0) return null;
    
    const sorted = files.map(f => {
      const fp = path.join(CRASH_DIR, f);
      const stat = fs.statSync(fp);
      return { file: f, path: fp, mtime: stat.mtimeMs };
    }).sort((a, b) => b.mtime - a.mtime);
    
    const newest = sorted[0];
    
    if (Date.now() - newest.mtime < 15000) {
      return fs.readFileSync(newest.path, 'utf8');
    }
  } catch (err) {
    console.error('[CrashAnalysis] Error reading crash reports:', err);
  }
  return null;
}

function execPromise(cmd) {
  return new Promise((resolve) => {
    exec(cmd, (err, stdout) => {
      if (err) resolve('');
      else resolve(stdout);
    });
  });
}

function getInstalledMods() {
  const modsDir = path.join(GAME_DIR, 'mods');
  if (!fs.existsSync(modsDir)) return [];
  const list = [];
  try {
    const files = fs.readdirSync(modsDir).filter(f => f.endsWith('.jar'));
    const AdmZip = require('adm-zip');
    for (const file of files) {
      const jarPath = path.join(modsDir, file);
      try {
        const zip = new AdmZip(jarPath);
        const entry = zip.getEntry('fabric.mod.json');
        if (entry) {
          const txt = entry.getData().toString('utf8');
          let id = null;
          let name = null;
          try {
            const parsed = JSON.parse(txt);
            id = parsed && parsed.id;
            name = parsed && parsed.name;
          } catch {
            const mId = txt.match(/"id"\s*:\s*"([^"]+)"/);
            id = mId ? mId[1] : null;
            const mName = txt.match(/"name"\s*:\s*"([^"]+)"/);
            name = mName ? mName[1] : null;
          }
          list.push({
            id: id || file.replace('.jar', ''),
            name: name || id || file,
            filename: file,
            path: jarPath
          });
        } else {
          list.push({
            id: file.replace('.jar', ''),
            name: file,
            filename: file,
            path: jarPath
          });
        }
      } catch (err) {
        list.push({
          id: file.replace('.jar', ''),
          name: file,
          filename: file,
          path: jarPath
        });
      }
    }
  } catch (err) {
    console.error('Error scanning mods:', err);
  }
  return list;
}

function findOffendingMod(report, logsText) {
  const text = (report || '') + '\n' + (logsText || '');
  if (!text.trim()) return null;

  const installedMods = getInstalledMods();
  if (installedMods.length === 0) return null;

  const depMatch = text.match(/Mod '([^'\s]+)'\s*\(([^)]+)\)\s*requires/i);
  if (depMatch) {
    const modId = depMatch[1].toLowerCase();
    const found = installedMods.find(m => m.id.toLowerCase() === modId);
    if (found) return found;
  }

  const reqMatch = text.match(/requires\s+(?:version\s+[^ ]+\s+or\s+later\s+)?of\s+mod\s+([a-zA-Z0-9_-]+)/i);
  if (reqMatch) {
    const modId = reqMatch[1].toLowerCase();
    const found = installedMods.find(m => m.id.toLowerCase() === modId);
    if (found) return found;
  }

  const jarMatches = [...text.matchAll(/~\[([^\]]+)\.jar/g)].map(m => m[1].toLowerCase());
  for (const jarName of jarMatches) {
    const found = installedMods.find(m => m.filename.toLowerCase().includes(jarName));
    if (found) return found;
  }

  const modIdMatches = [...text.matchAll(/\[([a-zA-Z0-9_-]+):[0-9]/g)].map(m => m[1].toLowerCase());
  for (const mId of modIdMatches) {
    const found = installedMods.find(m => m.id.toLowerCase() === mId);
    if (found) return found;
  }

  const mixinMatch = text.match(/from\s+mod\s+([a-zA-Z0-9_-]+)\s+failed/i);
  if (mixinMatch) {
    const modId = mixinMatch[1].toLowerCase();
    const found = installedMods.find(m => m.id.toLowerCase() === modId);
    if (found) return found;
  }

  const lines = text.split('\n');
  for (const line of lines) {
    if (line.includes('at ') && !line.includes('java.') && !line.includes('sun.') && !line.includes('net.minecraft.') && !line.includes('org.spongepowered.') && !line.includes('net.fabricmc.')) {
      for (const mod of installedMods) {
        const idClean = mod.id.toLowerCase().replace(/[-_]/g, '');
        const cleanLine = line.toLowerCase().replace(/[-_]/g, '');
        if (idClean.length > 3 && cleanLine.includes(idClean)) {
          return mod;
        }
      }
    }
  }

  return null;
}

function removeModFile(filePath) {
  try {
    const filename = path.basename(filePath);
    let deletedAny = false;

    const rootModPath = path.join(GAME_DIR, 'mods', filename);
    if (fs.existsSync(rootModPath)) {
      try {
        fs.unlinkSync(rootModPath);
        deletedAny = true;
      } catch (err) {
        console.error('Failed to delete root mod:', err);
      }
    }

    const profilesDir = path.join(GAME_DIR, 'profiles');
    if (fs.existsSync(profilesDir)) {
      const profiles = fs.readdirSync(profilesDir);
      for (const profileId of profiles) {
        const profileModPath = path.join(profilesDir, profileId, 'mods', filename);
        if (fs.existsSync(profileModPath)) {
          try {
            fs.unlinkSync(profileModPath);
            deletedAny = true;
          } catch (err) {
            console.error(`Failed to delete profile mod from ${profileId}:`, err);
          }
        }
      }
    }

    if (deletedAny) {
      return { success: true };
    }
    return { success: false, error: 'Silinecek mod dosyası bulunamadı.' };
  } catch (err) {
    console.error('Error removing mod file:', err);
    return { success: false, error: err.message };
  }
}

async function getSystemInfo() {
  const info = {
    motherboard: 'Bilinmiyor',
    cpu: 'Bilinmiyor',
    ram: 'Bilinmiyor',
    gpu: 'Bilinmiyor',
    vpn: false,
    dnsDpi: false
  };

  try {
    const cpus = os.cpus();
    if (cpus && cpus.length > 0) {
      info.cpu = cpus[0].model.trim();
    }
    const totalMem = os.totalmem();
    info.ram = Math.round(totalMem / (1024 * 1024 * 1024)) + ' GB';

    if (process.platform === 'win32') {
      const mbOut = await execPromise('wmic baseboard get manufacturer,product /format:list');
      const mbLines = mbOut.split('\n');
      let manufacturer = '';
      let product = '';
      for (const line of mbLines) {
        if (line.startsWith('Manufacturer=')) manufacturer = line.split('=')[1].trim();
        if (line.startsWith('Product=')) product = line.split('=')[1].trim();
      }
      if (manufacturer || product) {
        info.motherboard = `${manufacturer} ${product}`.trim();
      }

      const gpuOut = await execPromise('wmic path win32_VideoController get name /format:list');
      const gpuLines = gpuOut.split('\n');
      const gpuNames = [];
      for (const line of gpuLines) {
        if (line.startsWith('Name=')) {
          const g = line.split('=')[1].trim();
          if (g && !gpuNames.includes(g)) gpuNames.push(g);
        }
      }
      if (gpuNames.length > 0) {
        info.gpu = gpuNames.join(', ');
      }

      const netOut = await execPromise('wmic path win32_networkadapter where "NetConnectionStatus=2" get name,description /format:list');
      const vpnKeywords = ['tap', 'tun', 'vpn', 'wireguard', 'tailscale', 'zerotier', 'cloudflare', 'warp', 'fortinet', 'cisco', 'openvpn', 'proton', 'windscribe', 'mullvad'];
      const netLower = netOut.toLowerCase();
      let hasVpnAdapter = vpnKeywords.some(kw => netLower.includes(kw));

      const procOut = await execPromise('wmic process get name');
      const procLower = procOut.toLowerCase();
      const vpnProcesses = ['protonvpn.exe', 'windscribe.exe', 'mullvad.exe', 'wireguard.exe', 'openvpn.exe', 'warp.exe', 'forticlient.exe', 'anyconnect.exe'];
      let hasVpnProcess = vpnProcesses.some(proc => procLower.includes(proc));

      info.vpn = hasVpnAdapter || hasVpnProcess;

      const dpiProcesses = ['goodbyedpi.exe', 'winws.exe', 'spoofdpi.exe', 'demergi.exe', 'valedpi.exe', 'dnscrypt-proxy.exe', 'goodbyedpiui.exe'];
      info.dnsDpi = dpiProcesses.some(proc => procLower.includes(proc));
    } else {
      info.motherboard = 'Desteklenmiyor (Non-Windows)';
      info.gpu = 'Desteklenmiyor (Non-Windows)';
    }
  } catch (err) {
    console.error('Error gathering system info:', err);
  }

  return info;
}

function analyzeCrash(exitCode) {
  if (exitCode === 0) return null;
  
  const report = getLatestCrashReport();
  const logsText = logHistory.map(l => l.message).join('\n');
  
  let crashObj = null;

  if (report) {
    if (report.includes('OutOfMemoryError')) {
      crashObj = {
        code: 'SL-9002',
        title: 'Bellek Yetersiz (OutOfMemory)',
        message: 'Oyun için ayrılan RAM yetersiz kaldı. Ayarlar menüsünden RAM miktarını artırın.'
      };
    } else if (report.includes('Mixin apply failed') || report.includes('MixinTransformerError')) {
      crashObj = {
        code: 'SL-9003',
        title: 'Mod Uyumsuzluğu (Mixin)',
        message: 'Yüklenen modlardan biri uyumsuzluk yarattı. Profili onarmayı veya son yüklediğiniz modları kaldırmayı deneyin.'
      };
    } else if (report.includes('EXCEPTION_ACCESS_VIOLATION') || /ig.*dll|nvoglv.*|atio.*/i.test(report)) {
      crashObj = {
        code: 'SL-9004',
        title: 'Grafik Sürücüsü Hatası',
        message: 'OpenGL veya ekran kartı sürücünüz çöktü. Ekran kartı sürücülerinizi güncellemeyi deneyin.'
      };
    } else if (report.includes('ChunkStorage') || report.includes('AnvilException') || /region/i.test(report)) {
      crashObj = {
        code: 'SL-9005',
        title: 'Bozuk Dünya / Kayıt',
        message: 'Dünya yüklenirken harita dosyalarındaki bir bozukluk nedeniyle oyun çöktü.'
      };
    } else if (report.includes('shaderpack') || report.includes('resourcepack') || report.includes('ShaderException')) {
      crashObj = {
        code: 'SL-9006',
        title: 'Doku / Shader Hatası',
        message: 'Etkinleştirilen kaynak paketi veya shader oyunu çökertti. Ayarlardan shaderları kapatmayı deneyin.'
      };
    } else if (report.includes('NoClassDefFoundError') || report.includes('ClassNotFoundException')) {
      crashObj = {
        code: 'SL-9007',
        title: 'Eksik Bağımlılık',
        message: 'Bir modun çalışması için gereken yan kütüphane veya mod eksik.'
      };
    } else {
      crashObj = {
        code: 'SL-9008',
        title: 'Tanımlanamayan Çökme',
        message: 'Oyun çöktü ancak çökme raporu bilinen bir hata desenine uymuyor. Logları inceleyin.'
      };
    }
  } else {
    if (logsText.includes('OutOfMemoryError')) {
      crashObj = {
        code: 'SL-9002',
        title: 'Bellek Yetersiz (OutOfMemory)',
        message: 'Oyun için ayrılan RAM yetersiz kaldı. Ayarlar menüsünden RAM miktarını artırın.'
      };
    } else if (logsText.includes('Mixin apply failed') || logsText.includes('MixinTransformerError')) {
      crashObj = {
        code: 'SL-9003',
        title: 'Mod Uyumsuzluğu',
        message: 'Yüklenen modlardan biri uyumsuzluk yarattı. Profili onarmayı veya son yüklediğiniz modları kaldırmayı deneyin.'
      };
    } else {
      crashObj = {
        code: 'SL-9001',
        title: 'Oyun Beklenmedik Şekilde Kapandı',
        message: `Oyun sıfır olmayan bir çıkış kodu (${exitCode}) ile kapandı. Çökme raporu üretilmedi. Detaylar için Live Log terminaline bakın.`
      };
    }
  }

  const offendingMod = findOffendingMod(report, logsText);
  if (offendingMod) {
    crashObj.offendingMod = offendingMod;
  }

  return crashObj;
}

function openTerminalWindow(parentWindow) {
  if (terminalWindow && !terminalWindow.isDestroyed()) {
    terminalWindow.focus();
    return;
  }
  
  const isDev = process.env.NODE_ENV === 'development' || !!process.env.VITE_DEV_SERVER_URL;
  
  terminalWindow = new BrowserWindow({
    width: 900,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    frame: false,
    transparent: false,
    backgroundColor: '#0c0e12',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      sandbox: false,
    },
    icon: isDev
      ? path.join(__dirname, '../../assets/solarislogo.png')
      : path.join(process.resourcesPath, 'assets/solarislogo.png'),
  });
  
  terminalWindow.loadFile(path.join(__dirname, '../terminal.html'));
  
  terminalWindow.once('ready-to-show', () => {
    terminalWindow.show();
  });
  
  terminalWindow.on('closed', () => {
    terminalWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('terminal:getLogs', () => {
    return logHistory;
  });
  
  ipcMain.handle('terminal:clear', () => {
    clearLogs();
    return true;
  });
  
  ipcMain.on('terminal:open', () => {
    openTerminalWindow();
  });
  
  ipcMain.on('terminal:copyAll', () => {
    const text = logHistory.map(l => `[${l.timestamp}] ${l.message}`).join('\n');
    clipboard.writeText(text);
  });
  
  ipcMain.on('terminal:minimize', () => {
    terminalWindow?.minimize();
  });
  
  ipcMain.on('terminal:maximize', () => {
    if (!terminalWindow) return;
    if (terminalWindow.isMaximized()) {
      terminalWindow.unmaximize();
    } else {
      terminalWindow.maximize();
    }
  });
  
  ipcMain.on('terminal:close', () => {
    terminalWindow?.close();
  });

  ipcMain.handle('launcher:removeMod', async (_, filePath) => {
    const resolvedPath = path.resolve(filePath);
    const modsDir = path.join(GAME_DIR, 'mods');
    if (!resolvedPath.startsWith(modsDir)) {
      return { success: false, error: 'Güvenlik hatası: Sadece mod klasöründeki dosyalar silinebilir.' };
    }
    return removeModFile(resolvedPath);
  });

  ipcMain.handle('launcher:submitCrashReport', async (_, { username, minecraftVersion, solarisClientVersion }) => {
    try {
      const apiBase = process.env.VITE_API_BASE || 'https://api.example.com/api/v1';
      const sysInfo = await getSystemInfo();
      const installedMods = getInstalledMods();
      const modsList = installedMods.map(m => m.name);

      let latestLogText = '';
      const latestLogPath = path.join(GAME_DIR, 'logs', 'latest.log');
      if (fs.existsSync(latestLogPath)) {
        try {
          latestLogText = fs.readFileSync(latestLogPath, 'utf8');
        } catch (e) {
          latestLogText = `latest.log okunamadı: ${e.message}`;
        }
      } else {
        latestLogText = logHistory.map(l => `[${l.timestamp}] ${l.message}`).join('\n');
      }

      let crashReportText = '';
      try {
        const crashReport = getLatestCrashReport();
        if (crashReport) {
          crashReportText = crashReport;
        }
      } catch (e) {
        console.warn('Could not read crash report:', e);
      }

      const axios = require('axios');
      const params = new URLSearchParams();
      params.append('username', username || 'Bilinmeyen Kullanıcı');
      params.append('minecraft_version', minecraftVersion || '1.21.1');
      params.append('solaris_client_version', solarisClientVersion || 'Bilinmiyor');
      params.append('launcher_version', app.getVersion());
      params.append('system_info', JSON.stringify(sysInfo));
      params.append('mods_list', JSON.stringify(modsList));
      params.append('latest_log', latestLogText || 'Log kaydı bulunamadı.');
      params.append('crash_report', crashReportText || '');

      const response = await axios.post(`${apiBase}/reports/submit-crash`, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 30000
      });

      return { success: true, report_id: response.data.report_id };
    } catch (err) {
      console.error('Error submitting crash report:', err);
      const errMsg = err.response?.data?.detail || err.message;
      return { success: false, error: errMsg };
    }
  });
}

module.exports = {
  addLog,
  getLogs,
  clearLogs,
  analyzeCrash,
  openTerminalWindow,
  registerIpc,
};
