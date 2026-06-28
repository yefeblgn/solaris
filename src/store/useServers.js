

import { create } from 'zustand';
import * as serversApi from '../lib/api/servers';
import { useUI } from './useUI';

const TR_MAP = { ğ:'g', ş:'s', ç:'c', ı:'i', ö:'o', ü:'u', İ:'i', Ğ:'g', Ş:'s', Ç:'c', Ö:'o', Ü:'u' };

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

const MAX_LINES_PER_SERVER = 500;

let consoleUnsub = null;
let createProgressUnsub = null;

export const useServers = create((set, get) => ({
  servers: [],
  loading: false,
  engines: null,
  frpcAvailable: false,

  setFrpcAvailable: (val) => set({ frpcAvailable: val }),

  console: {},
  createProgress: null, 

  hydrate: async () => {
    set({ loading: true });
    try {
      const [servers, engines, frpc] = await Promise.all([
        window.electronAPI?.server?.list?.() ?? [],
        window.electronAPI?.server?.engines?.() ?? null,
        window.electronAPI?.server?.frpcAvailable?.() ?? { available: false },
      ]);
      set({
        servers: Array.isArray(servers) ? servers : [],
        engines: engines || null,
        frpcAvailable: !!frpc?.available,
      });
    } finally {
      set({ loading: false });
    }
    get().subscribe();
  },

  subscribe: () => {
    if (consoleUnsub) return;
    consoleUnsub = window.electronAPI?.server?.onConsole?.((entry) => {
      if (!entry || !entry.serverId) return;
      const { serverId, ts, channel, line } = entry;
      const cur = get().console[serverId] || { lines: [], status: 'running' };
      let lines = cur.lines.concat({ ts, channel, line });
      if (lines.length > MAX_LINES_PER_SERVER) lines = lines.slice(-MAX_LINES_PER_SERVER);
      let status = cur.status;
      if (line === '__exit__') {
        status = 'stopped';
        
        const stoppedServer = get().servers.find((s) => s.id === serverId);
        
        window.electronAPI?.server?.tunnelStop?.(serverId).catch?.(() => {});
        if (stoppedServer?.tunnel?.id) {
          serversApi.deleteTunnel(stoppedServer.tunnel.id).catch(() => {});
          window.electronAPI?.server?.attachTunnel?.(serverId, null);
        }
        
        get().refresh();
      } else if (channel === 'sys' && /Sunucu hazır/.test(line)) {
        status = 'running';
        const serverName = get().servers.find((s) => s.id === serverId)?.name;
        useUI.getState().addToast({ type: 'server.started', payload: { serverId, serverName } });
      }
      set({ console: { ...get().console, [serverId]: { lines, status } } });
    });

    createProgressUnsub = window.electronAPI?.server?.onCreateProgress?.((p) => {
      set({ createProgress: p });
      if (p?.step === 'done') {
        
        setTimeout(() => get().refresh(), 250);
      }
    });
  },

  unsubscribe: () => {
    try { consoleUnsub?.(); } catch {}
    try { createProgressUnsub?.(); } catch {}
    consoleUnsub = null;
    createProgressUnsub = null;
  },

  refresh: async () => {
    try {
      const servers = await window.electronAPI?.server?.list?.();
      set({ servers: Array.isArray(servers) ? servers : [] });
    } catch {  }
  },

  primeConsoleFromDisk: async (serverId) => {
    try {
      const lines = await window.electronAPI?.server?.recentLog?.(serverId);
      if (Array.isArray(lines)) {

        const existing = get().console[serverId];
        const serverFromList = get().servers.find((s) => s.id === serverId);
        const derivedStatus = existing?.status || serverFromList?.status || 'stopped';
        set({
          console: {
            ...get().console,
            [serverId]: {
              lines: lines.slice(-MAX_LINES_PER_SERVER),
              status: derivedStatus,
            },
          },
        });
      }
    } catch {  }
  },

  create: async (cfg) => {
    set({ createProgress: { step: 'start', message: 'Başlatılıyor…', percent: 0 } });
    try {
      const res = await window.electronAPI?.server?.create?.(cfg);
      if (res?.error) throw new Error(res.error);
      await get().refresh();
      return res;
    } finally {
      
      setTimeout(() => set({ createProgress: null }), 1200);
    }
  },

  remove: async (serverId) => {
    
    const server = get().servers.find((s) => s.id === serverId);
    if (server?.tunnel?.id) {
      try { await serversApi.deleteTunnel(server.tunnel.id); } catch {}
      try { await window.electronAPI?.server?.attachTunnel?.(serverId, null); } catch {}
    }
    const res = await window.electronAPI?.server?.delete?.(serverId);
    if (res?.success) await get().refresh();
    return res;
  },

  start: async (serverId) => {

    const existing = get().console[serverId];
    set({
      console: {
        ...get().console,
        [serverId]: { lines: existing?.lines || [], status: 'starting' },
      },
    });

    const res = await window.electronAPI?.server?.start?.(serverId);
    if (res?.success) {
      await get().refresh();
    } else {
      
      set({
        console: {
          ...get().console,
          [serverId]: { lines: get().console[serverId]?.lines || [], status: 'stopped' },
        },
      });
    }
    return res;
  },

  stop: async (serverId, opts) => {
    const res = await window.electronAPI?.server?.stop?.(serverId, opts);
    await get().refresh();
    return res;
  },

  send: async (serverId, command) =>
    window.electronAPI?.server?.send?.(serverId, command),

  startWithTunnel: async (serverId, { onStep, isAborted } = {}) => {
    const step = (msg, pct) => { try { onStep?.(msg, pct); } catch {} };
    const aborted = () => isAborted?.() === true;

    const sysLog = (line) => {
      const cur = get().console[serverId] || { lines: [], status: 'starting' };
      const lines = cur.lines.concat({ ts: Date.now(), channel: 'sys', line });
      set({ console: { ...get().console, [serverId]: { ...cur, lines: lines.slice(-MAX_LINES_PER_SERVER) } } });
    };

    const server = get().servers.find((s) => s.id === serverId);
    if (!server) return { success: false, error: 'NOT_FOUND' };

    if (aborted()) return { success: false, error: 'ABORTED' };
    step('Tünel kontrol ediliyor…', 5);
    const frpcRes = await window.electronAPI?.server?.frpcAvailable?.();
    if (!frpcRes?.available) {
      step('Tünel indiriliyor…', 10);
      sysLog('[Solaris] Tünel bileşeni bulunamadı, indiriliyor…');
      let downloadError = null;

      const unsub = window.electronAPI?.server?.onFrpcDownloadProgress?.((p) => {
        const pct = Math.round(10 + (p.percent || 0) * 0.35);
        step(p.step || 'Tünel indiriliyor…', pct);
        sysLog(`[Solaris] Tünel: ${p.step || 'indiriliyor…'} (${Math.round(p.percent || 0)}%)`);
      });

      try {
        const dlRes = await window.electronAPI?.server?.frpcDownload?.();
        if (dlRes?.error) throw new Error(dlRes.error);
        sysLog('[Solaris] Tünel bileşeni kuruldu ✓');
      } catch (e) {
        downloadError = e;
        sysLog(`[Solaris] Tünel indirme hatası: ${e.message}`);
      } finally {
        try { unsub?.(); } catch {}
      }

      if (downloadError) {
        if (downloadError.message.includes('SL-4003') || downloadError.message.includes('SL-4002')) {
          useUI.getState().openConfirm({
            title: 'Windows Defender Engeli (SL-4003)',
            message: 'Tünel bileşeni (solaris-tunnel.exe) Windows Defender tarafından engellendi.\n\n' +
                     'İstisna ekleme izni verilmedi veya Defender engeli aşılamadı. Sunucunuzu dışarıya açabilmek için lütfen şu adımlarla manuel dışlama ekleyin:\n\n' +
                     '1. Başlat menüsünden "Windows Güvenliği" uygulamasını açın.\n' +
                     '2. "Virüs ve tehdit koruması" -> "Ayarları yönet" kısmına girin.\n' +
                     '3. Sayfanın en altındaki "Dışlamalar" -> "Dışlama ekle veya kaldır"a tıklayın.\n' +
                     '4. "Dışlama ekle" butonuna basıp Klasör seçin ve şu konumu ekleyin:\n' +
                     '%APPDATA%\\SolarisLauncher',
            confirmLabel: 'Tamam',
            onConfirm: () => {}
          });
        }
        return { success: false, error: downloadError.message };
      }

      const recheckRes = await window.electronAPI?.server?.frpcAvailable?.();
      if (!recheckRes?.available) {
        sysLog('[Solaris] Tünel bileşeni doğrulanamadı.');
        return { success: false, error: 'FRPC_DOWNLOAD_FAILED' };
      }
    }

    if (aborted()) return { success: false, error: 'ABORTED' };
    step('Tünel oluşturuluyor…', 50);
    sysLog('[Solaris] Tünel oluşturuluyor…');
    const subdomain = sanitizeSubdomain(server.name);
    let allocation;
    try {
      allocation = await get().ensureTunnel(
        serverId,
        subdomain,
        server.engine,
        server.mcVersion,
        server.name,
        server.requiredMods,
      );
      sysLog(`[Solaris] Tünel hazır → ${allocation.public_host}`);
    } catch (e) {
      sysLog(`[Solaris] Tünel hatası: ${e?.message}`);
      return { success: false, error: e?.message || 'TUNNEL_ALLOC_FAILED' };
    }

    if (aborted()) return { success: false, error: 'ABORTED' };
    step('Tünel başlatılıyor…', 70);
    sysLog('[Solaris] frpc başlatılıyor…');
    try {
      const tRes = await window.electronAPI?.server?.tunnelStart?.(serverId);
      if (tRes?.error) throw new Error(tRes.error);
      sysLog('[Solaris] frpc bağlandı ✓');
    } catch (e) {
      sysLog(`[Solaris] frpc başlatma hatası: ${e?.message}`);
      return { success: false, error: e?.message || 'TUNNEL_START_FAILED' };
    }

    if (allocation?.id) {
      serversApi.tunnelHeartbeat(allocation.id).catch(() => {});
    }

    if (aborted()) {
      
      try { await window.electronAPI?.server?.tunnelStop?.(serverId); } catch {}
      return { success: false, error: 'ABORTED' };
    }
    step('Sunucu başlatılıyor…', 85);
    const startRes = await get().start(serverId);
    if (!startRes?.success) {
      
      try { await window.electronAPI?.server?.tunnelStop?.(serverId); } catch {}
      return startRes;
    }

    step('Hazır', 100);
    return { success: true, tunnel: allocation };
  },

  ensureTunnel: async (serverId, subdomain, engine, mcVersion, displayName, requiredMods) => {
    
    const modNames = Array.isArray(requiredMods)
      ? requiredMods.map((m) => m.slug || m.projectId || m.title).filter(Boolean)
      : null;
    const allocation = await serversApi.createTunnel({
      local_server_id: serverId,
      subdomain,
      engine,
      mc_version: mcVersion,
      display_name: displayName,
      required_mods: modNames?.length ? modNames : null,
    });
    
    await window.electronAPI?.server?.attachTunnel?.(serverId, allocation);
    await get().refresh();
    return allocation;
  },

  startTunnel: async (serverId) =>
    window.electronAPI?.server?.tunnelStart?.(serverId),

  stopTunnel: async (serverId) =>
    window.electronAPI?.server?.tunnelStop?.(serverId),
}));
