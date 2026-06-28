'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
    onCloseRequested: (cb) => {
      const l = () => cb();
      ipcRenderer.on('win:close-requested', l);
      return () => ipcRenderer.removeListener('win:close-requested', l);
    },
    respondClose: (data) => ipcRenderer.send('win:close-response', data),
  },

  auth: {
    getCode:          (provider) => ipcRenderer.invoke('auth:getCode', provider),
    microsoftLogin:   ()         => ipcRenderer.invoke('auth:microsoftLogin'),
    linkMinecraft:    ()         => ipcRenderer.invoke('auth:minecraftLink'),
    linkProvider:     (provider) => ipcRenderer.invoke('auth:linkProvider', provider),
    unlinkProvider:   (provider) => ipcRenderer.invoke('auth:unlinkProvider', provider),
    linkedAccounts:   ()         => ipcRenderer.invoke('auth:linkedAccounts'),
    
    login:      () => ipcRenderer.invoke('auth:getCode'),
    logout:     () => ipcRenderer.invoke('auth:logout'),
    getSession: () => ipcRenderer.invoke('auth:getSession'),
  },

  store: {
    get: (key) => ipcRenderer.invoke('store:get', key),
    set: (key, value) => ipcRenderer.invoke('store:set', key, value),
    delete: (key) => ipcRenderer.invoke('store:delete', key),
  },

  secureStore: {
    get: (key) => ipcRenderer.invoke('secureStore:get', key),
    set: (key, value) => ipcRenderer.invoke('secureStore:set', key, value),
    delete: (key) => ipcRenderer.invoke('secureStore:delete', key),
    isAvailable: () => ipcRenderer.invoke('secureStore:isAvailable'),
  },

  launcher: {
    getStatus: () => ipcRenderer.invoke('launcher:getStatus'),
    install: () => ipcRenderer.invoke('launcher:install'),
    launch: (nickname, options) => ipcRenderer.invoke('launcher:launch', nickname, options),
    kill: () => ipcRenderer.invoke('launcher:kill'),
    cancelLaunch: () => ipcRenderer.invoke('launcher:cancelLaunch'),
    syncMods: () => ipcRenderer.invoke('launcher:syncMods'),
    onProgress: (cb) => {
      const listener = (_, data) => cb(data);
      ipcRenderer.on('launcher:progress', listener);
      return () => ipcRenderer.removeListener('launcher:progress', listener);
    },
    onGameClose: (cb) => {
      const listener = (_, data) => cb(data);
      ipcRenderer.on('launcher:gameClose', listener);
      return () => ipcRenderer.removeListener('launcher:gameClose', listener);
    },
    removeMod: (filePath) => ipcRenderer.invoke('launcher:removeMod', filePath),
    submitCrashReport: (data) => ipcRenderer.invoke('launcher:submitCrashReport', data),
  },

  server: {
    ping: () => ipcRenderer.invoke('server:ping'),
  },

  guild: {
    widget: () => ipcRenderer.invoke('guild:widget'),
  },

  modrinth: {
    search: (opts) => ipcRenderer.invoke('modrinth:search', opts),
    categories: () => ipcRenderer.invoke('modrinth:categories'),
    project: (idOrSlug) => ipcRenderer.invoke('modrinth:project', idOrSlug),
    versions: (idOrSlug, type, mcVersion, loader) => ipcRenderer.invoke('modrinth:versions', { idOrSlug, type, mcVersion, loader }),
    listInstalled: (type) => ipcRenderer.invoke('modrinth:listInstalled', type),
    install: (opts) => ipcRenderer.invoke('modrinth:install', opts),
    uninstall: (opts) => ipcRenderer.invoke('modrinth:uninstall', opts),
    onProgress: (cb) => {
      const listener = (_, data) => cb(data);
      ipcRenderer.on('modrinth:progress', listener);
      return () => ipcRenderer.removeListener('modrinth:progress', listener);
    },
  },

  curseforge: {
    search: (opts) => ipcRenderer.invoke('curseforge:search', opts),
    categories: () => ipcRenderer.invoke('curseforge:categories'),
    project: (modId) => ipcRenderer.invoke('curseforge:project', modId),
    versions: (modId, type, mcVersion, loader) => ipcRenderer.invoke('curseforge:versions', { modId, type, mcVersion, loader }),
    listInstalled: (type) => ipcRenderer.invoke('curseforge:listInstalled', type),
    install: (opts) => ipcRenderer.invoke('curseforge:install', opts),
    uninstall: (opts) => ipcRenderer.invoke('curseforge:uninstall', opts),
    onProgress: (cb) => {
      const listener = (_, data) => cb(data);
      ipcRenderer.on('curseforge:progress', listener);
      return () => ipcRenderer.removeListener('curseforge:progress', listener);
    },
  },

  gameOptions: {
    read: () => ipcRenderer.invoke('gameOptions:read'),
    write: (updates) => ipcRenderer.invoke('gameOptions:write', updates),
  },

  shell: {
    openExternal: (url) => ipcRenderer.send('shell:openExternal', url),
  },

  system: {
    getMemory:   () => ipcRenderer.invoke('system:getMemory'),
    openPath:    (p) => ipcRenderer.invoke('system:openPath', p),
    openGameDir: () => ipcRenderer.invoke('system:openGameDir'),
    getLocale:   () => ipcRenderer.invoke('system:getLocale'),
    setLanguage: (code) => ipcRenderer.invoke('system:setLanguage', code),
  },

  storage: {
    getModsSize: () => ipcRenderer.invoke('storage:getModsSize'),
  },

  app: {
    quit: () => ipcRenderer.send('app:quit'),
    onTrayNavigate: (cb) => {
      const handler = (_, tab) => cb(tab);
      ipcRenderer.on('tray:navigate', handler);
      return () => ipcRenderer.removeListener('tray:navigate', handler);
    },
    onTrayOpenSettings: (cb) => {
      const handler = () => cb();
      ipcRenderer.on('tray:openSettings', handler);
      return () => ipcRenderer.removeListener('tray:openSettings', handler);
    },
    onShow: (cb) => {
      const handler = () => cb();
      ipcRenderer.on('window:show', handler);
      return () => ipcRenderer.removeListener('window:show', handler);
    },
  },

  rpc: {
    setActivity: (activity) => ipcRenderer.send('rpc:setActivity', activity),
    clear:       ()         => ipcRenderer.send('rpc:clear'),
    getPendingJoin:  () => ipcRenderer.invoke('rpc:getPendingJoin'),
    clearPendingJoin: () => ipcRenderer.invoke('rpc:clearPendingJoin'),
    
    onJoinGame: (cb) => {
      const l = (_, data) => cb(data);
      ipcRenderer.on('rpc:joinGame', l);
      return () => ipcRenderer.removeListener('rpc:joinGame', l);
    },
    
    onJoinRequest: (cb) => {
      const l = (_, data) => cb(data);
      ipcRenderer.on('rpc:joinRequest', l);
      return () => ipcRenderer.removeListener('rpc:joinRequest', l);
    },
  },

  notify: {
    show: (opts) => ipcRenderer.send('notify:show', opts),
    onChatClick: (cb) => {
      const listener = (_, peerId) => cb(peerId);
      ipcRenderer.on('notify:chat-click', listener);
      return () => ipcRenderer.removeListener('notify:chat-click', listener);
    },
  },

  server: {
    engines:       () => ipcRenderer.invoke('server:engines'),
    list:          () => ipcRenderer.invoke('server:list'),
    get:           (id) => ipcRenderer.invoke('server:get', id),
    create:        (cfg) => ipcRenderer.invoke('server:create', cfg),
    delete:        (id) => ipcRenderer.invoke('server:delete', id),
    update:        (id, patch) => ipcRenderer.invoke('server:update', { id, patch }),
    setRequiredMods: (id, mods) => ipcRenderer.invoke('server:setRequiredMods', { id, mods }),
    start:         (id) => ipcRenderer.invoke('server:start', id),
    stop:          (id, opts) => ipcRenderer.invoke('server:stop', { id, opts }),
    send:          (id, command) => ipcRenderer.invoke('server:send', { id, command }),
    recentLog:     (id) => ipcRenderer.invoke('server:recentLog', id),
    openFolder:    (id) => ipcRenderer.invoke('server:openFolder', id),
    setIcon:       (id) => ipcRenderer.invoke('server:setIcon', id),
    getIconUrl:    (id) => ipcRenderer.invoke('server:getIconUrl', id),
    installMod:    (id, opts) => ipcRenderer.invoke('server:installMod', { id, opts }),
    uninstallMod:  (id, opts) => ipcRenderer.invoke('server:uninstallMod', { id, opts }),
    listMods:      (id) => ipcRenderer.invoke('server:listMods', id),
    
    ping:          () => ipcRenderer.invoke('server:ping'),
    pingHost:      (host) => ipcRenderer.invoke('server:pingHost', host),
    
    tunnelStart:   (id) => ipcRenderer.invoke('server:tunnelStart', id),
    tunnelStop:    (id) => ipcRenderer.invoke('server:tunnelStop', id),
    tunnelStatus:  (id) => ipcRenderer.invoke('server:tunnelStatus', id),
    frpcAvailable: () => ipcRenderer.invoke('server:frpcAvailable'),
    frpcDownload:  () => ipcRenderer.invoke('server:frpcDownload'),
    frpcEnsureDefender: (opts) => ipcRenderer.invoke('server:frpcEnsureDefender', opts),
    attachTunnel:  (id, tunnel) => ipcRenderer.invoke('server:attachTunnel', { id, tunnel }),
    
    onCreateProgress: (cb) => {
      const l = (_, d) => cb(d);
      ipcRenderer.on('server:createProgress', l);
      return () => ipcRenderer.removeListener('server:createProgress', l);
    },
    onConsole: (cb) => {
      const l = (_, d) => cb(d);
      ipcRenderer.on('server:console', l);
      return () => ipcRenderer.removeListener('server:console', l);
    },
    onFrpcDownloadProgress: (cb) => {
      const l = (_, d) => cb(d);
      ipcRenderer.on('server:frpcDownloadProgress', l);
      return () => ipcRenderer.removeListener('server:frpcDownloadProgress', l);
    },
  },

  updater: {
    check:    () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install:  () => ipcRenderer.invoke('updater:install'),
    onAvailable:     (cb) => { const l = (_, d) => cb(d); ipcRenderer.on('updater:available', l);      return () => ipcRenderer.removeListener('updater:available', l); },
    onNotAvailable:  (cb) => { const l = ()    => cb();   ipcRenderer.on('updater:not-available', l);  return () => ipcRenderer.removeListener('updater:not-available', l); },
    onProgress:      (cb) => { const l = (_, d) => cb(d); ipcRenderer.on('updater:progress', l);       return () => ipcRenderer.removeListener('updater:progress', l); },
    onDownloaded:    (cb) => { const l = ()    => cb();   ipcRenderer.on('updater:downloaded', l);     return () => ipcRenderer.removeListener('updater:downloaded', l); },
    onError:         (cb) => { const l = (_, e) => cb(e); ipcRenderer.on('updater:error', l);          return () => ipcRenderer.removeListener('updater:error', l); },
  },

  launcherImport: {
    detect: () => ipcRenderer.invoke('import:detect'),
    run:    (launcherId, selections) => ipcRenderer.invoke('import:run', { launcherId, selections }),
  },

  versions: {
    listVanilla:       (opts)        => ipcRenderer.invoke('versions:listVanilla', opts || {}),
    listFabricMc:      ()            => ipcRenderer.invoke('versions:listFabricMc'),
    listFabricLoader:  (mcVersion)   => ipcRenderer.invoke('versions:listFabricLoader', mcVersion),
    listForge:         (mcVersion)   => ipcRenderer.invoke('versions:listForge', mcVersion),
    ensure:            (opts)        => ipcRenderer.invoke('versions:ensure', opts),
    onInstallProgress: (cb) => {
      const l = (_, d) => cb(d);
      ipcRenderer.on('versions:installProgress', l);
      return () => ipcRenderer.removeListener('versions:installProgress', l);
    },
  },

  profiles: {
    list:            ()                                => ipcRenderer.invoke('profiles:list'),
    create:          (opts)                            => ipcRenderer.invoke('profiles:create', opts),
    delete:          (id)                              => ipcRenderer.invoke('profiles:delete', id),
    getActive:       ()                                => ipcRenderer.invoke('profiles:active:get'),
    setActive:       (id)                              => ipcRenderer.invoke('profiles:active:set', id),
    listContent:     (profileId, type)                 => ipcRenderer.invoke('profiles:content:list', { profileId, type }),
    removeContent:   (profileId, type, filename)       => ipcRenderer.invoke('profiles:content:remove', { profileId, type, filename }),
    addContentFile:  (profileId, type, srcPath)        => ipcRenderer.invoke('profiles:content:addFile', { profileId, type, srcPath }),
    openFolder:      (id)                              => ipcRenderer.invoke('profiles:openFolder', id),
    ensureServerProfile: (serverProfileId, requiredMods, serverInfo) =>
      ipcRenderer.invoke('profiles:ensureServerProfile', { serverProfileId, requiredMods, serverInfo }),
    share:            (profileId) => ipcRenderer.invoke('profiles:share', profileId),
    importPreview:    (code)      => ipcRenderer.invoke('profiles:importPreview', code),
    importExecute:    (opts)      => ipcRenderer.invoke('profiles:importExecute', opts),
    importCancel:     ()          => ipcRenderer.invoke('profiles:importCancel'),
    onImportProgress: (cb) => {
      const l = (_, d) => cb(d);
      ipcRenderer.on('profiles:importProgress', l);
      return () => ipcRenderer.removeListener('profiles:importProgress', l);
    },
  },

  user: {
    pickBanner: () => ipcRenderer.invoke('user:pickBanner'),
  },


});

contextBridge.exposeInMainWorld('ipcRenderer', {
  send: (channel, ...args) => {
    const allowed = ['terminal:minimize', 'terminal:maximize', 'terminal:close', 'terminal:copyAll', 'terminal:open'];
    if (allowed.includes(channel)) ipcRenderer.send(channel, ...args);
  },
  invoke: (channel, ...args) => {
    const allowed = ['terminal:getLogs', 'terminal:clear'];
    if (allowed.includes(channel)) return ipcRenderer.invoke(channel, ...args);
  },
  on: (channel, cb) => {
    const allowed = ['terminal:log', 'terminal:clear'];
    if (allowed.includes(channel)) {
      const l = (event, ...args) => cb(event, ...args);
      ipcRenderer.on(channel, l);
      return () => ipcRenderer.removeListener(channel, l);
    }
  }
});

