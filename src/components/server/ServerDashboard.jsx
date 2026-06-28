import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ArrowLeft, Check, FolderOpen, Globe, Lock, Package, RefreshCw, Search, Sword, Trash2, Upload, Users } from 'lucide-react';
import { useServers } from '../../store/useServers';
import { useUI } from '../../store/useUI';
import { tunnelHeartbeat } from '../../lib/api/servers';
import { useT, getLanguage } from '../../i18n';

const PLUGIN_ENGINES = ['paper', 'spigot', 'bukkit'];
const MOD_ENGINES    = ['fabric', 'forge', 'quilt'];

function buildTabs(engine) {
  const e = (engine || '').toLowerCase();
  const tabs = [
    { id: 'console',  labelKey: 'servers.dashboard.tabs.console' },
    { id: 'players',  labelKey: 'servers.dashboard.tabs.players' },
  ];
  if (PLUGIN_ENGINES.includes(e)) tabs.push({ id: 'mods', labelKey: 'servers.dashboard.tabs.plugins' });
  else if (MOD_ENGINES.includes(e)) tabs.push({ id: 'mods', labelKey: 'servers.dashboard.tabs.mods' });
  tabs.push({ id: 'settings', labelKey: 'servers.dashboard.tabs.settings' });
  return tabs;
}

function PlayerListFromLog(lines) {
  const present = new Set();
  for (const e of lines) {
    if (!e?.line || e.channel !== 'out') continue;
    const join  = e.line.match(/:\s*([A-Za-z0-9_]{3,16}) joined the game/);
    const leave = e.line.match(/:\s*([A-Za-z0-9_]{3,16}) left the game/);
    if (join)  present.add(join[1]);
    if (leave) present.delete(leave[1]);
  }
  return [...present];
}

function SwitchField({ id, checked, onChange, label, hint, disabled }) {
  return (
    <div className={`flex items-center justify-between p-2.5 bg-white/3 border border-stroke rounded-lg ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
      <label htmlFor={id} className="flex flex-col gap-0.5" style={{ cursor: disabled ? 'default' : 'pointer' }}>
        <span className="text-[13px] font-semibold text-ink">{label}</span>
        {hint && <span className="text-[11px] text-ink-dim">{hint}</span>}
      </label>
      <label className={`relative inline-flex items-center w-[42px] h-6 flex-shrink-0 ${disabled ? 'cursor-default' : 'cursor-pointer'}`}>
        <input
          id={id}
          type="checkbox"
          className="hidden"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <span className={`absolute inset-0 rounded-full border transition-all duration-200 ${checked ? 'bg-frost-soft border-stroke-strong' : 'bg-white/10 border-stroke'}`}>
          <span className={`absolute left-0.5 top-0.5 w-4.5 h-4.5 rounded-full transition-all duration-200 ${checked ? 'translate-x-[18px] bg-ink' : 'bg-ink-dim'}`} />
        </span>
      </label>
    </div>
  );
}

function ConsoleTab({ serverId }) {
  const t = useT();
  const consoleData = useServers((s) => s.console[serverId]) || { lines: [], status: 'stopped' };
  const send = useServers((s) => s.send);
  const prime = useServers((s) => s.primeConsoleFromDisk);
  const [cmd, setCmd] = useState('');
  const scrollRef = useRef(null);
  const atBottomRef = useRef(true);

  useEffect(() => { prime(serverId); }, [serverId, prime]);

  useEffect(() => {
    if (!scrollRef.current || !atBottomRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [consoleData.lines]);

  const handleScroll = (e) => {
    const el = e.target;
    atBottomRef.current = (el.scrollHeight - el.clientHeight - el.scrollTop) < 24;
  };

  const handleSubmit = async () => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    await send(serverId, trimmed);
    setCmd('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto p-4 px-4.5 font-mono text-[12px] leading-relaxed text-ink-mid select-text cursor-text" ref={scrollRef} onScroll={handleScroll}>
        {consoleData.lines.length === 0 && (
          <div className="text-ink-dim text-center py-6">{t('servers.dashboard.console.empty')}</div>
        )}
        {consoleData.lines.map((entry, i) => (
          <div key={i} className="flex gap-2.5">
            <span className="text-ink-faint flex-shrink-0">{new Date(entry.ts).toLocaleTimeString(getLanguage(), { hour12: false })}</span>
            <span className={`break-all ${entry.channel === 'err' ? 'text-[#ffa1a8]' : entry.channel === 'sys' ? 'text-silver' : entry.channel === 'in' ? 'text-online' : ''}`}>{entry.line}</span>
          </div>
        ))}
      </div>
      <form className="flex gap-2 p-2.5 px-4.5 border-t border-stroke bg-surface/50" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <input
          className="flex-1 h-8 px-3 bg-white/5 border border-stroke rounded-lg text-ink font-mono text-[12.5px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50"
          placeholder={consoleData.status === 'running' ? t('servers.dashboard.console.placeholderRunning') : t('servers.dashboard.console.placeholderStopped')}
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          disabled={consoleData.status !== 'running'}
        />
        <button
          type="submit"
          className="h-8 px-3.5 bg-frost text-canvas border border-transparent rounded-lg text-[12px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={consoleData.status !== 'running' || !cmd.trim()}
        >{t('servers.dashboard.console.send')}</button>
      </form>
    </div>
  );
}

function PlayersTab({ serverId }) {
  const t = useT();
  const consoleData = useServers((s) => s.console[serverId]) || { lines: [] };
  const send = useServers((s) => s.send);
  const players = useMemo(() => PlayerListFromLog(consoleData.lines), [consoleData.lines]);

  return (
    <div className="flex flex-col gap-2.5 p-4 px-5.5 overflow-y-auto">
      <div className="flex items-center justify-between text-[12.5px] text-ink-mid">
        <span>{t('servers.dashboard.players.online', { n: players.length })}</span>
        <button className="h-7.5 px-3 rounded-lg border border-stroke bg-transparent text-ink-mid text-[12px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={() => send(serverId, 'list')}>{t('servers.dashboard.players.refresh')}</button>
      </div>
      {players.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-ink-dim text-[13px] text-center">{t('servers.dashboard.players.none')}</div>
      ) : (
        <ul className="list-none flex flex-col gap-1.5 p-0">
          {players.map((n) => (
            <li key={n} className="flex items-center gap-2.5 p-2 px-3 bg-white/3 border border-stroke rounded-lg">
              <span className="w-2 h-2 rounded-full bg-online shadow-[0_0_6px_rgba(61,214,140,0.5)]" />
              <span className="font-mono text-ink text-[13px] flex-1">{n}</span>
              <div className="flex gap-1">
                <button className="h-6.5 px-2 bg-white/3 border border-stroke rounded-md text-ink-mid text-[11px] cursor-pointer transition-colors hover:bg-white/10 hover:text-ink" onClick={() => send(serverId, `tell ${n} `)}>{t('servers.dashboard.players.message')}</button>
                <button className="h-6.5 px-2 bg-white/3 border border-stroke rounded-md text-ink-mid text-[11px] cursor-pointer transition-colors hover:bg-white/10 hover:text-ink" onClick={() => send(serverId, `kick ${n}`)}>{t('servers.dashboard.players.kick')}</button>
                <button className="h-6.5 px-2 bg-white/3 border border-stroke rounded-md text-ink-mid text-[11px] cursor-pointer transition-colors hover:bg-white/10 hover:text-ink" onClick={() => send(serverId, `ban ${n}`)}>{t('servers.dashboard.players.ban')}</button>
                <button className="h-6.5 px-2 bg-white/3 border border-stroke rounded-md text-ink-mid text-[11px] cursor-pointer transition-colors hover:bg-white/10 hover:text-ink" onClick={() => send(serverId, `op ${n}`)}>{t('servers.dashboard.players.op')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const MOD_CATEGORIES = [
  { id: 'optimization', labelKey: 'servers.dashboard.catMod.optimization' },
  { id: 'utility', labelKey: 'servers.dashboard.catMod.utility' },
  { id: 'library', labelKey: 'servers.dashboard.catMod.library' },
  { id: 'adventure', labelKey: 'servers.dashboard.catMod.adventure' },
  { id: 'magic', labelKey: 'servers.dashboard.catMod.magic' },
  { id: 'technology', labelKey: 'servers.dashboard.catMod.technology' },
  { id: 'decoration', labelKey: 'servers.dashboard.catMod.decoration' },
  { id: 'worldgen', labelKey: 'servers.dashboard.catMod.worldgen' },
  { id: 'management', labelKey: 'servers.dashboard.catMod.management' },
  { id: 'storage', labelKey: 'servers.dashboard.catMod.storage' },
];

const PLUGIN_CATEGORIES = [
  { id: 'utility', labelKey: 'servers.dashboard.catPlugin.utility' },
  { id: 'management', labelKey: 'servers.dashboard.catPlugin.management' },
  { id: 'game-mechanics', labelKey: 'servers.dashboard.catPlugin.game-mechanics' },
  { id: 'adventure', labelKey: 'servers.dashboard.catPlugin.adventure' },
  { id: 'optimization', labelKey: 'servers.dashboard.catPlugin.optimization' },
  { id: 'decoration', labelKey: 'servers.dashboard.catPlugin.decoration' },
  { id: 'library', labelKey: 'servers.dashboard.catPlugin.library' },
  { id: 'storage', labelKey: 'servers.dashboard.catPlugin.storage' },
];

function ModsTab({ server, onOpenRequired }) {
  const t = useT();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [hits, setHits] = useState([]);
  const [searching, setSearching] = useState(false);
  const [installing, setInstalling] = useState({});
  const [removing, setRemoving] = useState({});

  const installedIds = useMemo(
    () => new Set(files.map((f) => f.projectId).filter(Boolean)),
    [files],
  );

  const isPlugin = PLUGIN_ENGINES.includes(server.engine);
  const label = isPlugin ? t('servers.dashboard.tabs.plugins') : t('servers.dashboard.tabs.mods');
  const folderLabel = isPlugin ? 'plugins/' : 'mods/';
  const categoryList = isPlugin ? PLUGIN_CATEGORIES : MOD_CATEGORIES;

  const reload = async (syncRequired = false) => {
    setLoading(true);
    try {
      const list = await window.electronAPI?.server?.listMods?.(server.id);
      const updated = Array.isArray(list) ? list : [];
      setFiles(updated);
      if (syncRequired) {
        const newRequired = updated
          .filter((f) => f.projectId)
          .map((f) => ({
            projectId: f.projectId,
            slug: f.slug || '',
            title: f.title || f.filename,
            iconUrl: f.iconUrl || null,
          }));
        await window.electronAPI?.server?.setRequiredMods?.(server.id, newRequired);
        useServers.getState().refresh();
      }
    } finally { setLoading(false); }
  };

  useEffect(() => { reload(); }, [server.id]);

  useEffect(() => {
    if (!query.trim() && !selectedCat) { setHits([]); return; }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const cats = selectedCat ? [selectedCat] : undefined;
        const res = await window.electronAPI?.modrinth?.search?.({
          type: isPlugin ? 'plugin' : 'mod',
          query: query.trim(),
          limit: 10,
          sort: 'relevance',
          ...(cats ? { categories: cats } : {}),
        });
        if (!cancelled) setHits(res?.hits || []);
      } finally { if (!cancelled) setSearching(false); }
    }, 280);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, selectedCat, isPlugin]);

  const handleInstall = async (hit) => {
    const id = hit.project_id;
    if (installing[id]) return;
    setInstalling((s) => ({ ...s, [id]: true }));
    try {
      const res = await window.electronAPI?.server?.installMod?.(server.id, { projectId: id });
      if (res?.success) await reload(true);
    } finally {
      setInstalling((s) => { const n = { ...s }; delete n[id]; return n; });
    }
  };

  const handleRemove = async (filename) => {
    if (removing[filename]) return;
    setRemoving((s) => ({ ...s, [filename]: true }));
    try {
      const res = await window.electronAPI?.server?.uninstallMod?.(server.id, { filename });
      if (res?.success) await reload(true);
    } finally {
      setRemoving((s) => { const n = { ...s }; delete n[filename]; return n; });
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 px-5 overflow-y-auto h-full">
      {}
      <div className="flex items-center justify-between pb-2.5 border-b border-stroke">
        <div className="flex items-center gap-2 text-[14px] font-bold text-ink">
          <Package size={16} className="text-silver" />
          <span>{label}</span>
          <span className="text-ink-dim font-mono text-[12px] font-normal">{folderLabel}</span>
          {!loading && <span className="bg-frost-soft text-ink text-[11px] font-semibold px-2 py-0.5 rounded-full">{t('servers.dashboard.mods.files', { n: files.length })}</span>}
        </div>
        <div className="flex gap-1.5">
          <button
            className="flex items-center justify-center p-1.5 bg-white/3 border border-stroke rounded-lg text-ink-mid cursor-pointer transition-colors hover:bg-white/5 hover:text-ink hover:border-stroke-strong"
            onClick={() => window.electronAPI?.server?.openFolder?.(server.id)}
            aria-label={t('servers.dashboard.mods.openFolder')}
          >
            <FolderOpen size={13} />
          </button>
          <button
            className="flex items-center justify-center p-1.5 bg-white/3 border border-stroke rounded-lg text-ink-mid cursor-pointer transition-colors hover:bg-white/5 hover:text-ink hover:border-stroke-strong"
            onClick={reload}
            aria-label={t('servers.dashboard.mods.refresh')}
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {}
      <div className="relative flex items-center">
        <Search size={14} className="absolute left-3 text-ink-dim pointer-events-none" />
        <input
          className="w-full pl-9 pr-3.5 py-2 bg-white/3 border border-stroke rounded-xl text-ink text-[13px] outline-none transition-all focus:border-stroke-focus focus:bg-white/5 placeholder:text-ink-dim"
          placeholder={isPlugin ? t('servers.dashboard.mods.searchPlugin') : t('servers.dashboard.mods.searchMod')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {}
      <div className="flex flex-wrap gap-1.5 py-1">
        {categoryList.map((c) => (
          <button
            key={c.id}
            className={`px-2.5 py-1 rounded-full border border-stroke bg-white/3 text-ink-mid text-[11.5px] font-semibold cursor-pointer transition-colors hover:bg-white/5 hover:border-stroke-strong hover:text-ink whitespace-nowrap ${selectedCat === c.id ? 'border-stroke-strong bg-frost-soft text-ink' : ''}`}
            onClick={() => setSelectedCat(selectedCat === c.id ? '' : c.id)}
          >
            {t(c.labelKey)}
          </button>
        ))}
      </div>

      {}
      {(query || selectedCat) && (
        <div className="flex flex-col gap-2">
          {searching && <div className="text-ink-dim text-[13px] text-center py-6 flex items-center justify-center gap-2">{t('servers.dashboard.mods.searching')}</div>}
          {!searching && hits.length === 0 && <div className="text-ink-dim text-[13px] text-center py-6 flex items-center justify-center gap-2">{t('servers.dashboard.mods.noResults')}</div>}
          <div className="flex flex-col gap-1.5">
            {hits.map((h) => {
              const alreadyInstalled = installedIds.has(h.project_id);
              const installedFile = alreadyInstalled
                ? files.find((f) => f.projectId === h.project_id)
                : null;
              return (
                <div key={h.project_id} className="flex items-center gap-2.5 p-2 px-3 bg-white/3 border border-stroke rounded-xl transition-colors hover:border-stroke-strong hover:bg-white/5">
                  {h.icon_url
                    ? <img src={h.icon_url} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                    : <div className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center bg-frost-soft text-ink font-bold text-[16px]">{(h.title || '?')[0]}</div>}
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[13px] font-semibold text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis">{h.title}</span>
                    <span className="text-[11px] text-ink-dim font-normal">@{h.slug}</span>
                  </div>
                  {alreadyInstalled ? (
                    <button
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-danger/10 border border-danger/35 rounded-lg text-danger text-[12px] font-semibold cursor-pointer flex-shrink-0 transition-colors hover:bg-danger/20 disabled:opacity-50"
                      disabled={!!removing[installedFile?.filename]}
                      onClick={() => installedFile && handleRemove(installedFile.filename)}
                    >
                      {removing[installedFile?.filename]
                        ? <span className="ft-spinner" />
                        : <><Trash2 size={12} />{t('servers.dashboard.mods.remove')}</>}
                    </button>
                  ) : (
                    <button
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-frost text-canvas border border-transparent rounded-lg text-[12px] font-bold cursor-pointer flex-shrink-0 transition-colors hover:bg-white disabled:opacity-50"
                      disabled={!!installing[h.project_id]}
                      onClick={() => handleInstall(h)}
                    >
                      {installing[h.project_id]
                        ? <span className="ft-spinner" />
                        : <><Upload size={12} />{t('servers.dashboard.mods.install')}</>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {}
      {loading ? (
        <div className="text-ink-dim text-[13px] text-center py-6 flex items-center justify-center gap-2"><span className="ft-spinner" style={{ marginRight: 6 }} />{t('servers.dashboard.mods.loading')}</div>
      ) : files.length === 0 && !query && !selectedCat ? (
        <div className="text-ink-dim text-[13px] text-center py-6 flex items-center justify-center gap-2">
          {isPlugin ? t('servers.dashboard.mods.emptyPlugin') : t('servers.dashboard.mods.emptyMod')}
        </div>
      ) : !query && !selectedCat && (
        <div className="flex flex-col gap-1.5">
          {files.map((f) => {
            const displayName = f.title || f.filename;
            const initial = displayName[0].toUpperCase();
            const sizeMb = (f.size / 1024 / 1024).toFixed(2);
            return (
              <div key={f.filename} className="flex items-center gap-3 p-2.5 px-3.5 bg-white/3 border border-stroke rounded-xl transition-colors hover:border-stroke-strong">
                {f.iconUrl
                  ? <img src={f.iconUrl} alt="" className="w-8.5 h-8.5 rounded-lg flex-shrink-0 object-cover" />
                  : <div className="w-8.5 h-8.5 rounded-lg flex-shrink-0 bg-frost-soft text-ink flex items-center justify-center text-[15px] font-bold">{initial}</div>}
                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-ink whitespace-nowrap overflow-hidden text-overflow-ellipsis font-mono">{displayName}</span>
                  <span className="text-[11px] text-ink-dim">{sizeMb} MB</span>
                </div>
                <button
                  className="w-7.5 h-7.5 flex items-center justify-center bg-transparent border border-stroke rounded-lg text-ink-dim cursor-pointer transition-colors hover:bg-danger/10 hover:border-danger/30 hover:text-danger flex-shrink-0 disabled:opacity-40"
                  disabled={!!removing[f.filename]}
                  onClick={() => handleRemove(f.filename)}
                  aria-label={t('servers.dashboard.mods.removeAria')}
                >
                  {removing[f.filename] ? <span className="ft-spinner" /> : <Trash2 size={13} />}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SettingsTab({ server, onAfterChange, serverStatus }) {
  const t = useT();
  const [name,               setName]               = useState(server.name || '');
  const [motd,               setMotd]               = useState(server.motd || server.name || '');
  const [iconUrl,            setIconUrl]            = useState(null);
  const [ramGb,              setRamGb]              = useState(server.ramGb || 4);
  const [maxPlayers,         setMaxPlayers]         = useState(server.maxPlayers || 20);
  const [visibility,         setVisibility]         = useState(server.visibility || (server.publicFacing ? 'public' : 'private'));
  const [password,           setPassword]           = useState(server.password || '');
  const [autoStart,          setAutoStart]          = useState(!!server.autoStart);
  const [onlineMode,         setOnlineMode]         = useState(!!server.onlineMode);
  const [gamemode,           setGamemode]           = useState(server.gamemode || 'survival');
  const [difficulty,         setDifficulty]         = useState(server.difficulty || 'normal');
  const [pvp,                setPvp]                = useState(server.pvp != null ? !!server.pvp : true);
  const [allowFlight,        setAllowFlight]        = useState(!!server.allowFlight);
  const [enableCommandBlock, setEnableCommandBlock] = useState(!!server.enableCommandBlock);
  const [viewDistance,       setViewDistance]       = useState(server.viewDistance ?? 10);
  const [simulationDistance, setSimulationDistance] = useState(server.simulationDistance ?? 10);
  const [spawnProtection,    setSpawnProtection]    = useState(server.spawnProtection ?? 2);
  const [levelSeed,          setLevelSeed]          = useState(server.levelSeed || '');
  const [levelType,          setLevelType]          = useState(server.levelType || 'minecraft:default');
  const [spawnAnimals,       setSpawnAnimals]       = useState(server.spawnAnimals != null ? !!server.spawnAnimals : true);
  const [spawnMonsters,      setSpawnMonsters]      = useState(server.spawnMonsters != null ? !!server.spawnMonsters : true);
  const [spawnNpcs,          setSpawnNpcs]          = useState(server.spawnNpcs != null ? !!server.spawnNpcs : true);
  const [allowNether,        setAllowNether]        = useState(server.allowNether != null ? !!server.allowNether : true);

  useEffect(() => {
    window.electronAPI?.server?.getIconUrl?.(server.id)
      .then((url) => setIconUrl(url))
      .catch(() => {});
  }, [server.id]);

  const handlePickIcon = async () => {
    const result = await window.electronAPI?.server?.setIcon?.(server.id);
    if (result?.success) {
      const url = await window.electronAPI?.server?.getIconUrl?.(server.id);
      setIconUrl(url || null);
    }
  };
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const locked = serverStatus !== 'stopped';

  useEffect(() => {
    setName(server.name || '');
    setMotd(server.motd || server.name || '');
    setRamGb(server.ramGb || 4);
    setMaxPlayers(server.maxPlayers || 20);
    setVisibility(server.visibility || (server.publicFacing ? 'public' : 'private'));
    setPassword(server.password || '');
    setAutoStart(!!server.autoStart);
    setOnlineMode(!!server.onlineMode);
    setGamemode(server.gamemode || 'survival');
    setDifficulty(server.difficulty || 'normal');
    setPvp(server.pvp != null ? !!server.pvp : true);
    setAllowFlight(!!server.allowFlight);
    setEnableCommandBlock(!!server.enableCommandBlock);
    setViewDistance(server.viewDistance ?? 10);
    setSimulationDistance(server.simulationDistance ?? 10);
    setSpawnProtection(server.spawnProtection ?? 2);
    setLevelSeed(server.levelSeed || '');
    setLevelType(server.levelType || 'minecraft:default');
    setSpawnAnimals(server.spawnAnimals != null ? !!server.spawnAnimals : true);
    setSpawnMonsters(server.spawnMonsters != null ? !!server.spawnMonsters : true);
    setSpawnNpcs(server.spawnNpcs != null ? !!server.spawnNpcs : true);
    setAllowNether(server.allowNether != null ? !!server.allowNether : true);
  }, [server.id]);

  const save = async () => {
    setBusy(true);
    try {
      await window.electronAPI?.server?.update?.(server.id, {
        name: name.trim(), motd: motd.trim(), ramGb, maxPlayers,
        visibility, publicFacing: visibility === 'public',
        password: visibility !== 'public' ? password : '',
        autoStart, onlineMode,
        gamemode, difficulty, pvp, allowFlight, enableCommandBlock,
        viewDistance, simulationDistance, spawnProtection,
        levelSeed, levelType, spawnAnimals, spawnMonsters, spawnNpcs, allowNether,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 1600);
      onAfterChange?.();
    } finally { setBusy(false); }
  };

  const numField = (label, val, setter, min, max) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{label}</span>
      <input
        className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50"
        type="number"
        min={min}
        max={max}
        value={val}
        disabled={locked}
        onChange={(e) => setter(Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)))}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-3.5 p-4.5 px-5.5 overflow-y-auto">
      {locked && (
        <div className="flex items-center bg-idle/12 border border-idle/35 rounded-lg text-idle text-[12px] p-2.5 px-3">
          <AlertTriangle size={13} className="flex-shrink-0 mr-1.5" />
          {t('servers.dashboard.settings.lockedWarn')}
        </div>
      )}
      {}
      <div className="flex flex-col gap-2.5">
        <div className="text-[10px] font-bold tracking-[1.2px] uppercase text-silver pb-1 border-b border-stroke">{t('servers.dashboard.settings.icon')}</div>
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 rounded-lg flex-shrink-0 bg-white/3 border border-stroke overflow-hidden flex items-center justify-center">
            {iconUrl
              ? <img src={iconUrl} alt="Server icon" className="w-16 h-16 block" />
              : <span className="text-[10px] text-ink-dim text-center px-1">{t('servers.dashboard.settings.noIcon')}</span>}
          </div>
          <div className="flex flex-col gap-1">
            <button className="h-8 px-3.5 rounded-lg border border-stroke-strong bg-white/3 text-ink text-[12px] font-semibold cursor-pointer transition-colors hover:bg-hover disabled:opacity-50" onClick={handlePickIcon} disabled={locked}>
              {t('servers.dashboard.settings.pickIcon')}
            </button>
            <span className="text-[11px] text-ink-dim">{t('servers.dashboard.settings.iconHint')}</span>
          </div>
        </div>
      </div>

      {}
      <div className="flex flex-col gap-2.5">
        <div className="text-[10px] font-bold tracking-[1.2px] uppercase text-silver pb-1 border-b border-stroke">{t('servers.dashboard.settings.general')}</div>
        <label className="flex flex-col gap-1.5 col-span-2">
          <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.serverName')}</span>
          <span className="text-[11px] text-ink-dim font-normal">{t('servers.dashboard.settings.serverNameHint')}</span>
          <input className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={name} maxLength={32} disabled={locked} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 col-span-2">
          <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.motd')}</span>
          <span className="text-[11px] text-ink-dim font-normal">{t('servers.dashboard.settings.motdHint')}</span>
          <input className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={motd} maxLength={300} disabled={locked} onChange={(e) => setMotd(e.target.value)} placeholder={name || 'Solaris Yerel Sunucu'} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.ram', { ram: ramGb })}</span>
            <select className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={ramGb} disabled={locked} onChange={(e) => setRamGb(parseInt(e.target.value, 10))}>
              {[2,3,4,6,8,10,12,16].map((r) => <option key={r} value={r} className="bg-elevated text-ink">{r} GB</option>)}
            </select>
          </label>
          {numField(t('servers.dashboard.settings.maxPlayers'), maxPlayers, setMaxPlayers, 1, 500)}
        </div>

        {}
        <label className="flex flex-col gap-1.5 col-span-2" style={{ marginTop: 4 }}>
          <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.visibility')}</span>
          <select
            className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            <option value="public" className="bg-elevated text-ink">{t('servers.dashboard.settings.visPublic')}</option>
            <option value="friends" className="bg-elevated text-ink">{t('servers.dashboard.settings.visFriends')}</option>
            <option value="private" className="bg-elevated text-ink">{t('servers.dashboard.settings.visPrivate')}</option>
          </select>
        </label>

        {visibility !== 'public' && (
          <label className="flex flex-col gap-1.5 col-span-2">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.password')}</span>
            <input
              className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50"
              type="password"
              value={password}
              disabled={locked}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('servers.dashboard.settings.passwordPlaceholder')}
              maxLength={64}
            />
          </label>
        )}

        <SwitchField
          id="set-autostart"
          checked={autoStart}
          onChange={locked ? undefined : setAutoStart}
          disabled={locked}
          label={t('servers.dashboard.settings.autoStart')}
        />
        <SwitchField
          id="set-onlinemode"
          checked={onlineMode}
          onChange={locked ? undefined : setOnlineMode}
          disabled={locked}
          label="Online Mode"
          hint={t('servers.dashboard.settings.onlineModeHint')}
        />
      </div>

      {}
      <div className="flex flex-col gap-2.5">
        <div className="text-[10px] font-bold tracking-[1.2px] uppercase text-silver pb-1 border-b border-stroke">{t('servers.dashboard.settings.gameSection')}</div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.gamemode')}</span>
            <select className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={gamemode} disabled={locked} onChange={(e) => setGamemode(e.target.value)}>
              <option value="survival" className="bg-elevated text-ink">Survival</option>
              <option value="creative" className="bg-elevated text-ink">Creative</option>
              <option value="adventure" className="bg-elevated text-ink">Adventure</option>
              <option value="spectator" className="bg-elevated text-ink">Spectator</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.difficulty')}</span>
            <select className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={difficulty} disabled={locked} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="peaceful" className="bg-elevated text-ink">Peaceful</option>
              <option value="easy" className="bg-elevated text-ink">Easy</option>
              <option value="normal" className="bg-elevated text-ink">Normal</option>
              <option value="hard" className="bg-elevated text-ink">Hard</option>
            </select>
          </label>
        </div>
        <SwitchField id="set-pvp"    checked={pvp}                onChange={locked ? undefined : setPvp}                disabled={locked} label={t('servers.dashboard.settings.pvp')} />
        <SwitchField id="set-flight" checked={allowFlight}        onChange={locked ? undefined : setAllowFlight}        disabled={locked} label={t('servers.dashboard.settings.allowFlight')} />
        <SwitchField id="set-cmdb"   checked={enableCommandBlock} onChange={locked ? undefined : setEnableCommandBlock} disabled={locked} label={t('servers.dashboard.settings.commandBlock')} />
      </div>

      {}
      <div className="flex flex-col gap-2.5">
        <div className="text-[10px] font-bold tracking-[1.2px] uppercase text-silver pb-1 border-b border-stroke">{t('servers.dashboard.settings.perf')}</div>
        <div className="grid grid-cols-2 gap-3">
          {numField(t('servers.dashboard.settings.viewDistance'), viewDistance, setViewDistance, 2, 32)}
          {numField(t('servers.dashboard.settings.simDistance'), simulationDistance, setSimulationDistance, 3, 16)}
          {numField(t('servers.dashboard.settings.spawnProtection'), spawnProtection, setSpawnProtection, 0, 16)}
        </div>
      </div>

      {}
      <div className="flex flex-col gap-2.5">
        <div className="text-[10px] font-bold tracking-[1.2px] uppercase text-silver pb-1 border-b border-stroke">{t('servers.dashboard.settings.world')}</div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.worldType')}</span>
            <select className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={levelType} disabled={locked} onChange={(e) => setLevelType(e.target.value)}>
              <option value="minecraft:default" className="bg-elevated text-ink">{t('servers.dashboard.settings.worldNormal')}</option>
              <option value="minecraft:flat" className="bg-elevated text-ink">{t('servers.dashboard.settings.worldFlat')}</option>
              <option value="minecraft:large_biomes" className="bg-elevated text-ink">{t('servers.dashboard.settings.worldLargeBiomes')}</option>
              <option value="minecraft:amplified" className="bg-elevated text-ink">{t('servers.dashboard.settings.worldAmplified')}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider uppercase text-ink-dim">{t('servers.dashboard.settings.seed')}</span>
            <input className="h-9 px-3 bg-white/5 border border-stroke rounded-lg text-ink text-[13px] outline-none transition-colors focus:border-stroke-focus disabled:opacity-50" value={levelSeed} disabled={locked} placeholder={t('servers.dashboard.settings.seedPlaceholder')} onChange={(e) => setLevelSeed(e.target.value)} />
          </label>
        </div>
        <SwitchField id="set-animals"  checked={spawnAnimals}   onChange={locked ? undefined : setSpawnAnimals}   disabled={locked} label={t('servers.dashboard.settings.spawnAnimals')} />
        <SwitchField id="set-monsters" checked={spawnMonsters}  onChange={locked ? undefined : setSpawnMonsters}  disabled={locked} label={t('servers.dashboard.settings.spawnMonsters')} />
        <SwitchField id="set-npcs"     checked={spawnNpcs}      onChange={locked ? undefined : setSpawnNpcs}      disabled={locked} label={t('servers.dashboard.settings.spawnNpcs')} />
        <SwitchField id="set-nether"   checked={allowNether}    onChange={locked ? undefined : setAllowNether}    disabled={locked} label={t('servers.dashboard.settings.allowNether')} />
      </div>

      <div className="flex justify-end pt-2">
        <button className="h-8.5 px-4 rounded-lg border border-transparent bg-frost text-canvas text-[13px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed" onClick={save} disabled={busy || !name.trim()}>
          {saved ? <span className="flex items-center gap-1 text-online"><Check size={13} />{t('servers.dashboard.settings.saved')}</span> : busy ? t('servers.dashboard.settings.savePending') : t('servers.dashboard.settings.saveChanges')}
        </button>
      </div>
    </div>
  );
}

export default function ServerDashboard({ serverId, onClose, onOpenRequired }) {
  const t = useT();
  const server = useServers((s) => s.servers.find((x) => x.id === serverId));
  const consoleData = useServers((s) => s.console[serverId]);
  const refresh = useServers((s) => s.refresh);
  const startServer = useServers((s) => s.start);
  const stopServer = useServers((s) => s.stop);
  const removeServer = useServers((s) => s.remove);
  const startWithTunnel = useServers((s) => s.startWithTunnel);
  const frpcAvailable = useServers((s) => s.frpcAvailable);

  const [tab, setTab] = useState('console');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [startBusy, setStartBusy] = useState(false);
  const [startMsg, setStartMsg] = useState('');
  const [copiedIp, setCopiedIp] = useState(false);
  const startAbortRef = useRef(false);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    useUI.getState().setRpcDetails({ serverName: server?.name, serverTab: tab });
  }, [server?.name, tab]);

  useEffect(() => {
    if (!server?.tunnel?.id) return;
    if (server?.visibility !== 'public') return;
    
    tunnelHeartbeat(server.tunnel.id).catch(() => {});
    const id = setInterval(() => {
      tunnelHeartbeat(server.tunnel.id).catch(() => {});
    }, 60_000);
    return () => clearInterval(id);
  }, [server?.tunnel?.id, server?.visibility]);

  if (!server) {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-gradient-to-b from-canvas to-[#08080a]">
        <div className="flex-1 flex items-center justify-center p-6 text-ink-dim text-[13px] text-center">{t('servers.dashboard.root.notFound')}</div>
      </div>
    );
  }

  const status = consoleData?.status || server.status || 'stopped';
  const isRunning = status === 'running' || status === 'starting';

  const handleCancelStart = async () => {
    startAbortRef.current = true;
    setStartBusy(false);
    setStartMsg('');
    try { await window.electronAPI?.server?.stop?.(server.id, { force: true }); } catch {}
    try { await window.electronAPI?.server?.tunnelStop?.(server.id); } catch {}
    await refresh();
  };

  const handleStart = async () => {
    startAbortRef.current = false;
    setStartBusy(true);
    setStartMsg(t('servers.dashboard.root.starting'));
    let hasError = false;
    try {
      const res = await startWithTunnel(server.id, {
        onStep: (msg) => setStartMsg(msg),
        isAborted: () => startAbortRef.current,
      });
      if (startAbortRef.current) return;
      if (!res?.success && res?.error) {
        hasError = true;
        const msg = res.message || res.error;
        setStartMsg(t('servers.dashboard.root.errorPrefix', { msg }));
        setTimeout(() => { setStartBusy(false); setStartMsg(''); }, 4000);
      } else {
        setStartMsg('');
      }
    } catch (err) {
      if (!startAbortRef.current) {
        hasError = true;
        setStartMsg(t('servers.dashboard.root.errorPrefix', { msg: err.message }));
        setTimeout(() => { setStartBusy(false); setStartMsg(''); }, 4000);
      }
    } finally {
      if (!startAbortRef.current && !hasError) setStartBusy(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-gradient-to-b from-canvas to-[#08080a]">
      <div className="flex items-center gap-3.5 p-4 px-5.5 border-b border-stroke bg-surface/30">
        <button className="flex items-center gap-1 h-7.5 px-3 rounded-lg border border-stroke bg-transparent text-ink-mid text-[12px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={onClose}><ArrowLeft size={13} />{t('servers.dashboard.root.back')}</button>
        <div className="flex flex-col">
          <h2 className="text-[17px] font-extrabold text-ink m-0">{server.name}</h2>
          <span className="text-[11.5px] text-ink-dim">{server.engine} · {server.mcVersion} · {server.ramGb} GB</span>
        </div>
        <span className={`ml-auto px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full ${
          status === 'running' ? 'bg-online/12 text-online' : status === 'starting' ? 'bg-idle/12 text-idle' : 'bg-ink-dim/12 text-ink-dim'
        }`}>
          {status === 'running' ? t('servers.local.status.running') : status === 'starting' ? t('servers.local.status.starting') : t('servers.local.status.stopped')}
        </span>
        <div className="flex gap-1.5">
          {!isRunning && !startBusy && (
            <button className="h-7.5 px-3.5 rounded-lg border border-transparent bg-frost text-canvas text-[12.5px] font-bold cursor-pointer transition-colors hover:bg-white" onClick={handleStart}>{t('servers.dashboard.root.start')}</button>
          )}
          {!isRunning && startBusy && (
            <button className="h-7.5 px-3.5 rounded-lg border border-stroke-strong bg-white/3 text-ink text-[12.5px] font-semibold cursor-pointer transition-colors hover:bg-hover" onClick={handleCancelStart}>
              {startMsg || t('servers.dashboard.root.starting')} · {t('servers.dashboard.root.cancel')}
            </button>
          )}
          {isRunning && (
            <button className="h-7.5 px-3.5 rounded-lg border border-stroke-strong bg-white/3 text-ink text-[12.5px] font-semibold cursor-pointer transition-colors hover:bg-hover" onClick={() => stopServer(server.id, status === 'starting' ? { force: true } : {})}>{t('servers.dashboard.root.stop')}</button>
          )}
          <button className="h-7.5 px-3.5 rounded-lg border border-stroke bg-transparent text-ink-mid text-[12.5px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={() => window.electronAPI?.server?.openFolder?.(server.id)}>{t('servers.dashboard.root.folder')}</button>
          <button className="h-7.5 px-3.5 rounded-lg border border-danger/30 bg-danger/10 text-danger text-[12.5px] font-bold cursor-pointer transition-colors hover:bg-danger/20 disabled:opacity-40 disabled:cursor-not-allowed" onClick={() => setConfirmDelete(true)} disabled={isRunning}>{t('servers.dashboard.root.delete')}</button>
        </div>
      </div>

      {}
      {server.tunnel && (
        <div className="flex items-center justify-between p-2.5 px-3.5 bg-white/3 border border-stroke rounded-lg mx-5.5 mt-3.5">
          <div>
            <div className="font-mono text-[13px] text-silver font-semibold">{server.tunnel.public_host}</div>
            <div className="text-[11px] text-ink-dim mt-0.5">{t('servers.dashboard.root.tunnelHint')}</div>
          </div>
          <button
            className="h-6.5 px-2.5 rounded-md border border-stroke bg-transparent text-ink-mid text-[11px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink"
            onClick={() => {
              navigator.clipboard.writeText(server.tunnel.public_host);
              setCopiedIp(true);
              setTimeout(() => setCopiedIp(false), 2000);
            }}
          >{copiedIp ? t('servers.dashboard.root.copied') : t('servers.dashboard.root.copyIp')}</button>
        </div>
      )}

      <div className="flex gap-1 p-2.5 px-5.5 pb-0" style={{ marginTop: server.tunnel ? 10 : 0 }}>
        {buildTabs(server.engine).map((tb) => (
          <button
            key={tb.id}
            className={`px-3.5 py-2 bg-transparent text-ink-dim text-[12.5px] font-semibold cursor-pointer rounded-t-lg transition-colors hover:text-ink -mb-[1px] ${
              tab === tb.id ? 'bg-elevated border-t border-x border-stroke text-ink relative z-10' : ''
            }`}
            onClick={() => setTab(tb.id)}
          >{t(tb.labelKey)}</button>
        ))}
      </div>

      <div className="flex-1 bg-elevated border-t border-stroke flex flex-col min-h-0 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            className="flex-1 flex flex-col min-h-0"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {tab === 'console'  && <ConsoleTab serverId={server.id} />}
            {tab === 'players'  && <PlayersTab serverId={server.id} />}
            {tab === 'mods'     && <ModsTab server={server} onOpenRequired={onOpenRequired} />}
            {tab === 'settings' && <SettingsTab server={server} onAfterChange={refresh} serverStatus={status} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {confirmDelete && (
          <motion.div
            className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-[6px] flex items-center justify-center p-8"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setConfirmDelete(false)}
          >
            <motion.div
              className="w-[440px] max-w-[92vw] max-h-[86vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="flex items-center justify-between px-5.5 py-5 pb-3.5 border-b border-stroke gap-4 bg-surface">
                <div>
                  <span className="block text-[10.5px] font-extrabold uppercase tracking-widest text-silver mb-1">{t('servers.dashboard.root.deleteConfirmLabel')}</span>
                  <h2 className="text-[17px] font-extrabold text-ink m-0">{t('servers.dashboard.root.deleteTitle', { name: server.name })}</h2>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-5.5 bg-canvas">
                <p className="text-ink-mid text-[13.5px] leading-relaxed">{t('servers.dashboard.root.deleteBody')}</p>
              </div>
              <div className="flex items-center gap-2 p-[14px_22px] border-t border-stroke flex-shrink-0 bg-surface">
                <button className="h-8.5 px-4 rounded-lg border border-stroke bg-transparent text-ink-mid text-[13px] font-semibold cursor-pointer transition-colors hover:bg-hover hover:text-ink" onClick={() => setConfirmDelete(false)}>{t('servers.dashboard.root.cancelDelete')}</button>
                <div style={{ flex: 1 }} />
                <button className="h-8.5 px-4 rounded-lg border border-danger/30 bg-danger/14 text-danger text-[13px] font-bold cursor-pointer transition-colors hover:bg-danger/24" onClick={async () => {
                  await removeServer(server.id);
                  setConfirmDelete(false);
                  onClose?.();
                }}>{t('servers.dashboard.root.deletePermanent')}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
