'use strict';

const path = require('path');
const { app } = require('electron');

const Module = require('module');
const nodeModulesPath = path.join(app.getAppPath(), 'node_modules');
const originalNodeModulePaths = Module._nodeModulePaths;
Module._nodeModulePaths = function (from) {
  const paths = originalNodeModulePaths.call(this, from);
  if (!paths.includes(nodeModulesPath)) {
    paths.push(nodeModulesPath);
  }
  return paths;
};

require('dotenv').config({ path: path.join(__dirname, '../.env.production'), override: true });
require('dotenv').config({ path: path.join(__dirname, '../.env'), override: true });
if (process.env.NODE_ENV === 'development') {
  require('dotenv').config({ path: path.join(__dirname, '../.env.development'), override: true });
  require('dotenv').config({ path: path.join(__dirname, '../.env.local'), override: true });
}

process.on('uncaughtException', (err) => {
  console.error('[Main] Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Main] Unhandled rejection:', reason);
});

const { BrowserWindow, Notification, ipcMain, shell, dialog, protocol, globalShortcut } = require('electron');

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-oop-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('enable-hardware-overlays');

const os = require('os');
const { autoUpdater } = require('electron-updater');

const i18n = require('./modules/i18n');

app.setName('Solaris Launcher');
if (process.platform === 'win32') {
  app.setAppUserModelId('Solaris Launcher');
}

const isDev = !app.isPackaged;

protocol.registerSchemesAsPrivileged([
  { scheme: 'cfproxy', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}
app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    
    mainWindow.setAlwaysOnTop(true);
    mainWindow.focus();
    mainWindow.setAlwaysOnTop(false);
  }
});

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.logger = require('electron').app ? null : console;

autoUpdater.on('update-available', (info) => {
  
  const notes = (info.releaseNotes || '').toString();
  const mandatory = notes.toLowerCase().includes('[mandatory]');
  mainWindow?.webContents.send('updater:available', { version: info.version, releaseNotes: notes, mandatory });
});
autoUpdater.on('update-not-available', () => {
  mainWindow?.webContents.send('updater:not-available');
});
autoUpdater.on('download-progress', (progress) => {
  mainWindow?.webContents.send('updater:progress', {
    percent: Math.round(progress.percent),
    transferred: progress.transferred,
    total: progress.total,
  });
});
let updateDownloaded = false;
let isInstallingUpdate = false;
autoUpdater.on('update-downloaded', () => {
  updateDownloaded = true;
  mainWindow?.webContents.send('updater:downloaded');
});
autoUpdater.on('error', (err) => {
  mainWindow?.webContents.send('updater:error', err.message);
});

let store, authModule, microsoftAuthModule, launcherModule, secureStore, migration, modrinth, curseforge, gameOptions, rpcModule, trayModule, serverManager, frpcManager, importManager, profilesModule, versionInstaller, profileShare;

let mainWindow  = null;
let mainReady    = false;

function focusMainWindow() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.setAlwaysOnTop(true);
    setTimeout(() => {
      mainWindow.setAlwaysOnTop(false);
    }, 500);
  }
}

function tryRevealMain() {
  if (!mainReady) return;
  mainWindow?.show();

  if (!isDev) {
    setTimeout(() => { autoUpdater.checkForUpdates().catch(() => {}); }, 600);
    
    setInterval(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 15 * 60 * 1000);
  }

  setTimeout(() => {
    if (!serverManager) return;
    let servers;
    try { servers = serverManager.listServers(); } catch { return; }
    for (const s of servers) {
      if (!s.autoStart) continue;
      serverManager
        .startServer(s.id, (entry) => {
          mainWindow?.webContents?.send('server:console', { serverId: s.id, ...entry });
        })
        .catch(() => {});
    }
  }, 2000);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    frame: false,
    transparent: false,
    backgroundColor: '#111318',
    resizable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      sandbox: false,
    },
    icon: isDev
      ? path.join(__dirname, '../assets/solarislogo.png')
      : path.join(process.resourcesPath, 'assets/solarislogo.png'),
    titleBarStyle: 'hidden',
  });

  mainWindow.setAspectRatio(16 / 9);

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    mainReady = true;
    tryRevealMain();
    if (isDev) {
      mainWindow.webContents.openDevTools();
    }
  });

  mainWindow.on('close', (e) => {
    if (app.isQuitting) return; 
    const closeBehaviorSet = store ? store.get('settings.closeBehaviorSet') : false;
    const closeBehavior = store ? (store.get('settings.closeBehavior') || 'tray') : 'tray';

    if (!closeBehaviorSet) {
      
      e.preventDefault();
      mainWindow.webContents.send('win:close-requested');
      return;
    }

    if (closeBehavior === 'tray') {
      e.preventDefault();
      mainWindow.hide();
      
      if (!app._trayNotifShown && trayModule) {
        app._trayNotifShown = true;
        try {
          const t = trayModule.getTray();
          if (t && !t.isDestroyed()) {
            t.displayBalloon({
              title: i18n.t('balloon.title'),
              content: i18n.t('balloon.content'),
              iconType: 'info',
              noSound: false,
            });
          }
        } catch {  }
      }
    }
    if (closeBehavior === 'quit') {
      app.isQuitting = true;
      
    }
  });

  mainWindow.on('show', () => {
    mainWindow.webContents.send('window:show');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function loadMainModules() {
  try {

    migration = require('./modules/migration');
    await migration.runMineciXToBLGNMigration();
    await migration.runBLGNToSolarisMigration();

    store = require('./modules/store');
    secureStore = require('./modules/secureStore');
    authModule = require('./modules/auth');
    microsoftAuthModule = require('./modules/microsoftAuth');
    rpcModule = require('./modules/rpc');
    launcherModule = require('./modules/launcher');
    modrinth = require('./modules/modrinth');
    curseforge = require('./modules/curseforge');
    gameOptions = require('./modules/gameOptions');
    serverManager = require('./modules/serverManager');
    frpcManager = require('./modules/frpcManager');
    
    try { require('./modules/modBridge').start({ frpcManager }); }
    catch (e) { console.warn('[main] modBridge start failed:', e.message); }
    importManager = require('./modules/importManager');
    profilesModule = require('./modules/profiles');
    profilesModule.runMigration(store);
    versionInstaller = require('./modules/versionInstaller');
    profileShare = require('./modules/profileShare');

    trayModule = require('./modules/tray');

    const axios = require('axios');
    protocol.handle('cfproxy', async (request) => {
      const targetUrl = 'https://' + request.url.slice('cfproxy://'.length);
      try {
        const res = await axios.get(targetUrl, {
          responseType: 'arraybuffer',
          timeout: 10000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Referer': 'https://www.curseforge.com/',
            'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
          },
        });
        return new Response(res.data, {
          status: 200,
          headers: {
            'Content-Type': res.headers['content-type'] || 'image/png',
            'Cache-Control': 'public, max-age=86400',
            'Access-Control-Allow-Origin': '*',
          },
        });
      } catch {
        return new Response('', { status: 404 });
      }
    });

    const { session } = require('electron');
    session.defaultSession.webRequest.onBeforeSendHeaders(
      { urls: ['https://www.curseforge.com/*'] },
      (details, callback) => {
        const headers = { ...details.requestHeaders };
        const uaKey = Object.keys(headers).find(k => k.toLowerCase() === 'user-agent') || 'User-Agent';
        if (headers[uaKey]) headers[uaKey] = headers[uaKey].replace(/ Electron\/[\d.]+/, '');
        headers['Referer'] = 'https://www.curseforge.com/';
        callback({ requestHeaders: headers });
      },
    );

    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      if (permission === 'media' || permission === 'mediaKeySystem') return callback(true);
      callback(false);
    });

    registerIpcHandlers();

    try { i18n.initFrom(store.get('uiLanguage')); } catch {}

    trayModule.createTray(mainWindow);

    rpcModule.setMainWindow(mainWindow);
    rpcModule.connect().catch(() => {});
  } catch (err) {
    console.error('[Main] Failed to load modules:', err);
    app.exit(0);
  }
}

app.whenReady().then(async () => {
  createWindow();
  
  await loadMainModules();
});

app.on('will-quit', () => {
  console.log('[Main] Will-quit event fired. Forcefully exiting process to prevent background hanging...');
  app.exit(0);
});

app.on('before-quit', async (e) => {
  app.isQuitting = true;
  if (updateDownloaded && !isInstallingUpdate) {
    e.preventDefault();
    isInstallingUpdate = true;
    console.log('[Main] App is quitting with a pending update. Installing...');
    autoUpdater.quitAndInstall(false, true);
    return;
  }
  try { globalShortcut.unregisterAll(); } catch {}

  if (launcherModule) {
    try { launcherModule.killGame(); } catch (err) { console.warn('[Main] failed to kill game:', err.message); }
  }
  
  if (serverManager && frpcManager) {
    try {
      const running = serverManager.listServers().filter((s) => s.status !== 'stopped');
      if (running.length > 0) {
        e.preventDefault();
        await Promise.allSettled(running.map((s) => Promise.allSettled([
          frpcManager.stopTunnel(s.id),
          serverManager.stopServer(s.id, { force: false }),
        ])));
        app.quit();
      }
    } catch (err) {
      console.warn('[Main] graceful shutdown failed:', err.message);
    }
  }
});

app.on('window-all-closed', () => {

  if (process.platform !== 'darwin' && app.isQuitting) {
    if (trayModule) trayModule.destroyTray();
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

function registerIpcHandlers() {
  
  rpcModule.registerIpc();
  const logManager = require('./modules/logManager');
  logManager.registerIpc();


  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.close());

  ipcMain.on('win:close-response', (_event, { choice, remember }) => {
    if (!mainWindow) return;
    if (choice === 'quit') {
      if (remember && store) {
        store.set('settings.closeBehavior', 'quit');
        store.set('settings.closeBehaviorSet', true);
      }
      app.isQuitting = true;
      mainWindow.close();
    } else {
      
      if (remember && store) {
        store.set('settings.closeBehavior', 'tray');
        store.set('settings.closeBehaviorSet', true);
      }
      mainWindow.hide();
    }
  });

  ipcMain.handle('auth:getCode', async (_event, provider) => {
    const res = await authModule.getCode(provider);
    if (res.success) focusMainWindow();
    return res;
  });

  ipcMain.handle('auth:login', async () => {
    const res = await authModule.getCode();
    if (res.success) focusMainWindow();
    return res;
  });

  ipcMain.handle('auth:logout', async () => {
    return { success: true };
  });

  ipcMain.handle('auth:getSession', async () => {
    return null; 
  });

  ipcMain.handle('auth:microsoftLogin', async () => {
    const clientId = process.env.MICROSOFT_CLIENT_ID || '';
    const tenantId = process.env.MICROSOFT_TENANT_ID || 'consumers';
    if (!clientId) return { success: false, error: 'NOT_CONFIGURED', message: 'MICROSOFT_CLIENT_ID ayarlı değil.' };
    try {
      const result = await microsoftAuthModule.startMicrosoftLogin(clientId, tenantId);
      focusMainWindow();
      return { success: true, ...result };
    } catch (err) {
      if (err.message === 'user_cancelled') return { success: false, error: 'CANCELLED' };
      return { success: false, error: 'OAUTH_ERROR', message: err.message };
    }
  });

  ipcMain.handle('auth:minecraftLink', async () => {
    try {
      const result = await microsoftAuthModule.startMinecraftLink();
      focusMainWindow();
      return { success: true, ...result };
    } catch (err) {
      if (err.message === 'user_cancelled') return { success: false, error: 'CANCELLED' };
      if (err.message === 'no_minecraft_license') return { success: false, error: 'NO_MC_LICENSE', message: 'Bu Microsoft hesabında Minecraft lisansı yok.' };
      if (err.message === 'no_xbox_account') return { success: false, error: 'NO_XBOX', message: 'Bu hesabın Xbox profili yok.' };
      console.error('[Auth] minecraftLink error:', err.message);
      return { success: false, error: 'CHAIN_ERROR', message: err.message };
    }
  });

  ipcMain.handle('auth:linkProvider', async (_event, provider) => {
    if (provider === 'microsoft') {
      const clientId = process.env.MICROSOFT_CLIENT_ID || '';
      const tenantId = process.env.MICROSOFT_TENANT_ID || 'consumers';
      if (!clientId) return { success: false, error: 'NOT_CONFIGURED' };
      try {
        const result = await microsoftAuthModule.startMicrosoftLogin(clientId, tenantId);
        focusMainWindow();
        return { success: true, ...result };
      } catch (err) {
        if (err.message === 'user_cancelled') return { success: false, error: 'CANCELLED' };
        return { success: false, error: 'OAUTH_ERROR', message: err.message };
      }
    }
    
    const res = await authModule.getCode(provider);
    if (res.success) focusMainWindow();
    return res;
  });

  ipcMain.handle('auth:unlinkProvider', async (_event, _provider) => {
    
    return { success: false, error: 'NOT_IMPLEMENTED' };
  });

  ipcMain.handle('auth:linkedAccounts', async () => {
    
    return null;
  });

  ipcMain.handle('store:get', async (_, key) => {
    return store.get(key);
  });

  ipcMain.handle('store:set', async (_, key, value) => {
    store.set(key, value);
    return true;
  });

  ipcMain.handle('store:delete', async (_, key) => {
    store.delete(key);
    return true;
  });

  ipcMain.handle('secureStore:get', async (_, key) => {
    return secureStore.get(key);
  });

  ipcMain.handle('secureStore:set', async (_, key, value) => {
    secureStore.set(key, value);
    return true;
  });

  ipcMain.handle('secureStore:delete', async (_, key) => {
    secureStore.delete(key);
    return true;
  });

  ipcMain.handle('secureStore:isAvailable', async () => {
    return secureStore.isAvailable();
  });

  ipcMain.handle('modrinth:search', async (_, opts) => {
    try { return await modrinth.search(opts || {}); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('modrinth:categories', async () => {
    try { return await modrinth.listCategories(); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('modrinth:project', async (_, idOrSlug) => {
    try { return await modrinth.getProject(idOrSlug); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('modrinth:versions', async (_, { idOrSlug, type, mcVersion, loader }) => {
    try { return await modrinth.getProjectVersions(idOrSlug, type, mcVersion, loader); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('modrinth:listInstalled', async (_, type) => {
    try { return await modrinth.listInstalled(type); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('modrinth:install', async (_, opts) => {
    try {
      let installOpts = { ...opts };
      if (opts?.targetProfileId) {
        const dirMap = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
        const subDir = dirMap[opts.type] || 'mods';
        installOpts.targetDir = path.join(profilesModule.profileDir(opts.targetProfileId), subDir);
        delete installOpts.targetProfileId;
      }
      return await modrinth.install(installOpts, (progress) => {
        mainWindow?.webContents.send('modrinth:progress', { ...progress, projectId: opts?.projectId, type: opts?.type });
      });
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('modrinth:uninstall', async (_, opts) => {
    try { return await modrinth.uninstall(opts || {}); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('curseforge:search', async (_, opts) => {
    try { return await curseforge.search(opts || {}); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('curseforge:categories', async () => {
    try { return await curseforge.listCategories(); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('curseforge:project', async (_, modId) => {
    try { return await curseforge.getProject(modId); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('curseforge:versions', async (_, { modId, type, mcVersion, loader }) => {
    try { return await curseforge.getProjectVersions(modId, type, mcVersion, loader); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('curseforge:listInstalled', async (_, type) => {
    try { return await curseforge.listInstalled(type); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('curseforge:install', async (_, opts) => {
    try {
      let installOpts = { ...opts };
      if (opts?.targetProfileId) {
        const dirMap = { mod: 'mods', resourcepack: 'resourcepacks', shader: 'shaderpacks' };
        const subDir = dirMap[opts.type] || 'mods';
        installOpts.targetDir = path.join(profilesModule.profileDir(opts.targetProfileId), subDir);
        delete installOpts.targetProfileId;
      }
      return await curseforge.install(installOpts, (progress) => {
        mainWindow?.webContents.send('curseforge:progress', { ...progress, projectId: opts?.projectId, type: opts?.type });
      });
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('curseforge:uninstall', async (_, opts) => {
    try { return await curseforge.uninstall(opts || {}); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('gameOptions:read', async () => {
    try { return gameOptions.read(); }
    catch (err) { return { exists: false, error: err.message, options: {} }; }
  });

  ipcMain.handle('gameOptions:write', async (_, updates) => {
    try { return gameOptions.write(updates || {}); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('launcher:getStatus', async () => {
    return launcherModule.getInstallStatus();
  });

  ipcMain.handle('launcher:install', async () => {
    return launcherModule.installAll((progress) => {
      mainWindow?.webContents.send('launcher:progress', progress);
    });
  });

  ipcMain.handle('launcher:launch', async (_, nickname, options) => {
    if (rpcModule) {
      rpcModule.disconnect().catch(() => {});
    }
    return launcherModule.launch(nickname, (progress) => {
      mainWindow?.webContents.send('launcher:progress', progress);
    }, (result) => {
      mainWindow?.webContents.send('launcher:gameClose', result);
      if (rpcModule) {
        rpcModule.connect().catch(() => {});
      }
    }, options || {});
  });

  ipcMain.handle('launcher:syncMods', async () => {
    return launcherModule.syncMods((progress) => {
      mainWindow?.webContents.send('launcher:progress', progress);
    });
  });

  ipcMain.handle('launcher:kill', async () => {
    launcherModule.killGame();
    return { success: true };
  });

  ipcMain.handle('launcher:cancelLaunch', async () => {
    launcherModule.cancelLaunch();
    return { success: true };
  });

  ipcMain.handle('server:ping', async () => {
    try {
      const res = await require('axios').get(
        'https://api.mcsrvstat.us/3/play.yefeblgn.net',
        { timeout: 8000, headers: { 'User-Agent': 'SolarisLauncher/2.0' } }
      );
      return res.data;
    } catch { return { online: false }; }
  });

  ipcMain.handle('server:pingHost', async (_, host) => {
    if (!host || typeof host !== 'string') return { online: false };
    const safeHost = host.replace(/[^a-zA-Z0-9._:\-]/g, '');
    const axios = require('axios');
    const headers = { 'User-Agent': 'SolarisLauncher/2.0' };

    try {
      const res = await axios.get(
        `https://api.mcsrvstat.us/3/${safeHost}`,
        { timeout: 10000, headers }
      );
      if (res.data && res.data.online) return res.data;
    } catch {  }

    try {
      const res = await axios.get(
        `https://api.mcstatus.io/v2/status/java/${encodeURIComponent(safeHost)}`,
        { timeout: 10000, headers }
      );
      const d = res.data;
      if (d && d.online) {
        return {
          online: true,
          players: { online: d.players?.online ?? 0, max: d.players?.max ?? 0 },
          version: d.version?.name_clean || d.version?.name_raw || null,
          motd: d.motd ? { clean: [d.motd.clean].flat().filter(Boolean) } : undefined,
          icon: d.icon || null,
          ip: d.ip_address || null,
          port: d.port || null,
          hostname: d.host || safeHost,
          source: 'mcstatus.io',
        };
      }
    } catch {  }

    return { online: false };
  });

  ipcMain.handle('guild:widget', async () => {
    try {
      const res = await require('axios').get(
        'https://discord.com/api/guilds/919985525635571793/widget.json',
        { timeout: 8000 }
      );
      return res.data;
    } catch { return null; }
  });

  ipcMain.on('shell:openExternal', (_, url) => {
    const allowed = [
      'https://discord.com',
      'https://discord.gg',
      'https://minecraftforge.net',
      'https://fabricmc.net',
      'https://adoptium.net',
      'https://modrinth.com',
      'https://example.com',
      'https://aka.ms',
      'https://mc-heads.net',
      'https://github.com',
      'https://www.curseforge.com',
      'https://curseforge.com',
    ];
    const isAllowed = allowed.some(prefix => url.startsWith(prefix));
    if (isAllowed) shell.openExternal(url);
  });

  ipcMain.handle('system:getMemory', () => ({
    totalGb: Math.round(os.totalmem() / (1024 ** 3) * 10) / 10,
    freeGb:  Math.round(os.freemem()  / (1024 ** 3) * 10) / 10,
  }));

  ipcMain.handle('system:openPath', async (_, p) => {
    return shell.openPath(p);
  });

  ipcMain.handle('system:openGameDir', async () => {
    const gameDir = path.join(app.getPath('appData'), 'SolarisLauncher');
    return shell.openPath(gameDir);
  });

  ipcMain.handle('system:getLocale', () => {
    try { return app.getLocale() || ''; } catch { return ''; }
  });

  ipcMain.handle('system:setLanguage', (_, code) => {
    try { i18n.setLanguage(code); } catch {}
    return true;
  });

  ipcMain.handle('storage:getModsSize', async () => {
    try {
      const fs   = require('fs');
      const path = require('path');
      const modsDir = path.join(app.getPath('appData'), 'SolarisLauncher', 'mods');
      const walk = (dir) => {
        let size = 0;
        try {
          for (const f of fs.readdirSync(dir)) {
            const full = path.join(dir, f);
            const stat = fs.statSync(full);
            if (stat.isDirectory()) size += walk(full);
            else size += stat.size;
          }
        } catch {}
        return size;
      };
      return { bytes: walk(modsDir) };
    } catch { return { bytes: 0 }; }
  });

  ipcMain.on('app:quit', () => {
    app.isQuitting = true;
    app.quit();
  });

  const shipConsole = (serverId, entry) => {
    mainWindow?.webContents.send('server:console', { serverId, ...entry });
  };

  ipcMain.handle('server:engines', () => serverManager.ENGINES);
  ipcMain.handle('server:list',    () => serverManager.listServers());
  ipcMain.handle('server:get',     (_, id) => serverManager.getServer(id));

  ipcMain.handle('server:create', async (_, cfg) => {
    try {
      return await serverManager.createServer(cfg || {}, (p) => {
        mainWindow?.webContents.send('server:createProgress', p);
      });
    } catch (err) {
      return { error: err.message || 'CREATE_FAILED' };
    }
  });

  ipcMain.handle('server:delete', async (_, id) => {
    try { return serverManager.deleteServer(id); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:update', async (_, { id, patch }) => {
    try { return serverManager.updateServer(id, patch || {}); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('server:setRequiredMods', async (_, { id, mods }) => {
    try { return serverManager.setRequiredMods(id, mods); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('server:start', async (_, id) => {
    try {
      const res = await serverManager.startServer(id, (entry) => shipConsole(id, entry));
      return res;
    } catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:stop', async (_, { id, opts }) => {
    try { return await serverManager.stopServer(id, opts || {}); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:send', async (_, { id, command }) => {
    try { return serverManager.sendCommand(id, command); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:recentLog', async (_, id) => {
    try { return serverManager.getRecentLog(id); }
    catch { return []; }
  });

  ipcMain.handle('server:openFolder', async (_, id) => {
    try { return shell.openPath(serverManager.serverDir(id)); }
    catch (err) { return err.message; }
  });

  ipcMain.handle('server:installMod', async (_, { id, opts }) => {
    try {
      const fs = require('fs');
      const pathMod = require('path');
      const meta = serverManager.getServer(id);
      if (!meta) return { success: false, error: 'NOT_FOUND' };
      const isPluginEngine = ['paper', 'spigot', 'bukkit'].includes(meta.engine);
      const folder = isPluginEngine ? 'plugins' : 'mods';
      const targetDir = pathMod.join(serverManager.serverDir(id), folder);
      const res = await modrinth.install({ ...opts, type: 'mod', targetDir }, (progress) => {
        mainWindow?.webContents.send('modrinth:progress', { ...progress, serverId: id });
      });
      if (res?.success && res.filename) {
        const idxPath = pathMod.join(targetDir, 'modrinth-index.json');
        let idx = {};
        try { if (fs.existsSync(idxPath)) idx = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch {}
        idx[res.filename] = {
          filename: res.filename,
          projectId: res.projectId || opts.projectId || null,
          slug: res.slug || null,
          title: res.title || null,
          iconUrl: res.iconUrl || null,
          versionId: res.versionId || null,
          installedAt: new Date().toISOString(),
        };
        try { fs.writeFileSync(idxPath, JSON.stringify(idx, null, 2), 'utf8'); } catch {}
      }
      return res;
    } catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:uninstallMod', async (_, { id, opts }) => {
    try {
      const fs = require('fs');
      const pathMod = require('path');
      const meta = serverManager.getServer(id);
      if (!meta) return { success: false, error: 'NOT_FOUND' };
      const isPluginEngine = ['paper', 'spigot', 'bukkit'].includes(meta.engine);
      const folder = isPluginEngine ? 'plugins' : 'mods';
      const targetDir = pathMod.join(serverManager.serverDir(id), folder);
      const res = await modrinth.uninstall({ ...opts, type: 'mod', targetDir });
      if (res?.success && res.filename) {
        const idxPath = pathMod.join(targetDir, 'modrinth-index.json');
        try {
          if (fs.existsSync(idxPath)) {
            const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
            delete idx[res.filename];
            fs.writeFileSync(idxPath, JSON.stringify(idx, null, 2), 'utf8');
          }
        } catch {}
      }
      return res;
    } catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:listMods', async (_, id) => {
    try {
      const fs = require('fs');
      const pathMod = require('path');
      const meta = serverManager.getServer(id);
      if (!meta) return [];
      const isPluginEngine = ['paper', 'spigot', 'bukkit'].includes(meta.engine);
      const folder = isPluginEngine ? 'plugins' : 'mods';
      const dir = pathMod.join(serverManager.serverDir(id), folder);
      if (!fs.existsSync(dir)) return [];
      const idxPath = pathMod.join(dir, 'modrinth-index.json');
      let idx = {};
      try { if (fs.existsSync(idxPath)) idx = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch {}
      return fs.readdirSync(dir)
        .filter((f) => /\.jar$/i.test(f))
        .map((f) => {
          const stat = fs.statSync(pathMod.join(dir, f));
          const meta = idx[f] || {};
          return {
            filename: f,
            size: stat.size,
            mtime: stat.mtime.toISOString(),
            projectId: meta.projectId || null,
            title: meta.title || null,
            iconUrl: meta.iconUrl || null,
            slug: meta.slug || null,
          };
        });
    } catch { return []; }
  });

  ipcMain.handle('server:setIcon', async (_, id) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: i18n.t('dialog.pickServerIcon'),
      filters: [{ name: 'Resim', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return { success: false, canceled: true };
    try { return serverManager.setServerIcon(id, result.filePaths[0]); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('server:getIconUrl', (_, id) => {
    try { return serverManager.getServerIconUrl(id); }
    catch { return null; }
  });

  ipcMain.handle('user:pickBanner', async (_, options) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: i18n.t('dialog.pickBanner'),
      filters: [{ name: 'Resim', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths.length) return { canceled: true };
    const filePath = result.filePaths[0];
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const mimeMap = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
    const data = require('fs').readFileSync(filePath);
    const isPlus = options?.isPlus || false;
    const maxBytes = isPlus ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (data.length > maxBytes) return { error: 'too_large' };
    return { data: new Uint8Array(data), name: path.basename(filePath), type: mimeMap[ext] || 'image/png' };
  });

  ipcMain.handle('server:attachTunnel', async (_, { id, tunnel }) => {
    try { return serverManager.attachTunnel(id, tunnel); }
    catch (err) { return { error: err.message }; }
  });
  ipcMain.handle('server:frpcAvailable', () => ({ available: frpcManager.isAvailable() }));

  ipcMain.handle('server:frpcEnsureDefender', async (_, opts) => {
    try { return await frpcManager.ensureDefenderExclusions(opts || {}); }
    catch (err) { return { success: false, error: err.message }; }
  });
  ipcMain.handle('server:frpcDownload', async () => {
    try {
      const dest = await frpcManager.downloadFrpc((step, percent) => {
        mainWindow?.webContents?.send('server:frpcDownloadProgress', { step, percent });
      });
      return { success: true, path: dest };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });
  ipcMain.handle('server:tunnelStart', async (_, id) => {
    try {
      const meta = serverManager.getServer(id);
      if (!meta) return { success: false, error: 'NOT_FOUND' };
      if (!meta.tunnel) return { success: false, error: 'NO_TUNNEL_ATTACHED' };
      const localPort = serverManager.localPortFor(id);
      return await frpcManager.startTunnel(
        { serverId: id, tunnel: meta.tunnel, localPort },
        (entry) => shipConsole(id, entry),
      );
    } catch (err) { return { success: false, error: err.message }; }
  });
  ipcMain.handle('server:tunnelStop', async (_, id) => {
    try { return await frpcManager.stopTunnel(id); }
    catch (err) { return { success: false, error: err.message }; }
  });
  ipcMain.handle('server:tunnelStatus', async (_, id) => {
    try { return frpcManager.tunnelStatus(id); }
    catch { return { running: false }; }
  });

  ipcMain.on('notify:show', (_, opts) => {
    try {
      if (!Notification.isSupported()) return;
      const { title, body, peerId } = opts || {};
      if (!title || !body) return;

      const winVisible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
      if (winVisible) return;

      const iconPath = isDev
        ? require('path').join(__dirname, '../assets/solarislogo.png')
        : require('path').join(process.resourcesPath, 'assets/solarislogo.png');

      const n = new Notification({
        title: String(title).slice(0, 90),
        body:  String(body).slice(0, 260),
        icon:  iconPath,
        silent: false,
      });
      n.on('click', () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isMinimized()) mainWindow.restore();
        if (!mainWindow.isVisible()) mainWindow.show();
        mainWindow.focus();
        if (peerId) mainWindow.webContents.send('notify:chat-click', peerId);
      });
      n.show();
    } catch (err) {
      console.warn('[Notify] show failed:', err.message);
    }
  });

  ipcMain.handle('import:detect', () => importManager.detect());
  ipcMain.handle('import:run', async (_, { launcherId, selections }) => {
    return importManager.importFrom(launcherId, selections);
  });

  ipcMain.handle('updater:check', async () => {
    if (isDev) return { isDev: true };
    try { await autoUpdater.checkForUpdates(); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('updater:download', async () => {
    try { await autoUpdater.downloadUpdate(); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('updater:install', () => {
    isInstallingUpdate = true;
    autoUpdater.quitAndInstall(false, true);
  });

  ipcMain.handle('profiles:list', () => profilesModule.listProfiles(store));
  ipcMain.handle('profiles:create', (_, { id, name, mcVersion, loader, loaderVersion, iconDataUrl }) =>
    profilesModule.createProfile(id, name, { mcVersion, loader, loaderVersion, iconDataUrl }));
  ipcMain.handle('profiles:delete', (_, id) => profilesModule.deleteProfile(id, store));
  ipcMain.handle('profiles:active:get', () => profilesModule.getActiveProfile(store));
  ipcMain.handle('profiles:active:set', (_, id) => profilesModule.setActiveProfile(id, store));
  ipcMain.handle('profiles:content:list', (_, { profileId, type }) => profilesModule.listProfileContent(profileId, type));
  ipcMain.handle('profiles:content:remove', (_, { profileId, type, filename }) => profilesModule.removeProfileContent(profileId, type, filename));
  ipcMain.handle('profiles:content:addFile', (_, { profileId, type, srcPath }) => profilesModule.addContentFile(profileId, type, srcPath));
  ipcMain.handle('profiles:openFolder', (_, id) => profilesModule.openProfileFolder(id));
  ipcMain.handle('profiles:ensureServerProfile', (_, { serverProfileId, requiredMods, serverInfo }) =>
    profilesModule.ensureServerProfile(serverProfileId, requiredMods, serverInfo || {}, store));

  ipcMain.handle('profiles:share', async (_, profileId) => {
    try { return await profileShare.generateShareCode(profileId); }
    catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('profiles:importPreview', async (_, code) => {
    try { return await profileShare.previewShareCode(code); }
    catch (err) { return { success: false, error: err.message }; }
  });

  ipcMain.handle('profiles:importExecute', async (event, { shareData, profileName }) => {
    try {
      return await profileShare.executeImport(shareData, profileName, (progress) => {
        event.sender.send('profiles:importProgress', progress);
      });
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('profiles:importCancel', () => {
    profileShare.cancelImport();
    return { success: true };
  });

  ipcMain.handle('versions:listVanilla',       (_, opts)            => versionInstaller.listVanillaVersions(opts || {}));
  ipcMain.handle('versions:listFabricMc',      ()                   => versionInstaller.listFabricMcVersions());
  ipcMain.handle('versions:listFabricLoader',  (_, mcVersion)       => versionInstaller.listFabricLoaderVersions(mcVersion));
  ipcMain.handle('versions:listForge',         (_, mcVersion)       => versionInstaller.listForgeVersions(mcVersion));
  ipcMain.handle('versions:ensure',            (_, opts)            => {
    return versionInstaller.ensureVersion(opts, (payload) => {
      mainWindow?.webContents.send('versions:installProgress', payload);
    });
  });

}
