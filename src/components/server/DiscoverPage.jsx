import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Circle, Clock, Copy, Globe, Package, RefreshCw, Search, Server, Star, Users, X, Puzzle, Play } from 'lucide-react';
import { discoverServers } from '../../lib/api/servers';
import { useServerFavorites } from '../../store/useServerFavorites';
import { useT, t as translate } from '../../i18n';

const ENGINE_LABELS = {
  vanilla: 'Vanilla', paper: 'Paper', fabric: 'Fabric',
  quilt: 'Quilt', forge: 'Forge', spigot: 'Spigot', bukkit: 'Bukkit',
};

const ACTIVE_THRESHOLD_MS = 10 * 60 * 1000;

function parseUtcMs(iso) {
  if (!iso) return null;
  const s = (iso.endsWith('Z') || iso.includes('+')) ? iso : iso + 'Z';
  return new Date(s).getTime();
}

function isActive(server) {
  const t = parseUtcMs(server.last_dialed_at);
  if (t == null) return false;
  return Date.now() - t < ACTIVE_THRESHOLD_MS;
}

function sinceLabel(iso) {
  const ts = parseUtcMs(iso);
  if (ts == null) return translate('servers.time.unknown');
  const ms = Date.now() - ts;
  const min = Math.floor(ms / 60000);
  if (min <= 0) return translate('servers.time.justNow');
  if (min < 60) return translate('servers.time.minAgo', { n: min });
  return translate('servers.time.hourAgo', { n: Math.floor(min / 60) });
}

function uptimeLabel(iso) {
  const ts = parseUtcMs(iso);
  if (ts == null) return '—';
  const ms = Date.now() - ts;
  if (ms < 0) return translate('servers.time.lt1min');
  const min = Math.floor(ms / 60000);
  if (min < 1) return translate('servers.time.lt1min');
  if (min < 60) return translate('servers.time.min', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return translate('servers.time.hourMin', { h, m: min % 60 });
  return translate('servers.time.dayHour', { d: Math.floor(h / 24), h: h % 24 });
}

function OwnerAvatar({ src, name, className = 'w-6 h-6 rounded-full object-cover' }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const srcs = [
    src || null,
    `https://mc-heads.net/avatar/${encodeURIComponent(name || 'Steve')}/32`,
    'https://mc-heads.net/avatar/Steve/32',
  ].filter(Boolean);
  const current = srcs[srcIdx];
  const onError = () => { if (srcIdx < srcs.length - 1) setSrcIdx(i => i + 1); };
  return (
    <img
      className={className}
      src={current}
      alt={name}
      onError={onError}
    />
  );
}

function ModpackModal({ server, launchState, onInstall, onSkip, onClose }) {
  const t = useT();
  const busy = launchState === 'installing' || launchState === 'launching' || launchState === 'running';
  const mods = server.required_mods || [];
  const shown = mods.slice(0, 4);
  const extra = Math.max(0, mods.length - 4);

  return (
    <motion.div
      className="fixed inset-0 z-[500] bg-black/72 backdrop-blur-[8px] flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="relative w-[420px] max-w-[92vw] bg-elevated border border-stroke-strong rounded-2xl overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.75)] flex flex-col"
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="absolute top-3 right-3 z-10 w-7 h-7 border-none rounded-lg bg-black/35 text-white/65 cursor-pointer flex items-center justify-center transition-colors hover:bg-black/60 hover:text-white" onClick={onClose}><X size={14} /></button>

        {}
        <div className="relative h-[130px] overflow-hidden flex-shrink-0">
          <div className="absolute inset-0 bg-linear-to-br from-[#12082a] via-[#1a0c36] to-canvas" />
          <div className="absolute inset-0 flex items-center justify-center text-silver/60">
            <Puzzle size={36} strokeWidth={1.5} />
          </div>
        </div>

        {}
        <div className="p-[22px_24px_18px] flex flex-col gap-2.5 bg-canvas">
          <h2 className="text-[20px] font-extrabold text-ink m-0 tracking-tight">{t('servers.modpack.title')}</h2>
          <p className="text-[13px] text-ink-mid m-0 leading-relaxed">
            <strong className="text-silver">{server.display_name || server.subdomain}</strong>
            {' '}{t('servers.modpack.requiresPre')}{' '}
            <strong className="text-silver">{t('servers.modpack.modsCount', { n: mods.length })}</strong>
            {' '}{t('servers.modpack.requiresPost')}
          </p>

          {mods.length > 0 && (
            <div className="flex flex-wrap gap-1.75 mt-1">
              {shown.map((m, i) => (
                <div key={i} className="flex items-center gap-1.25 h-6.5 px-2.5 bg-white/5 border border-stroke rounded-full text-[11.5px] text-ink whitespace-nowrap max-w-[160px] overflow-hidden">
                  <Package size={11} className="shrink-0" />
                  <span className="overflow-hidden text-ellipsis whitespace-nowrap">{m}</span>
                </div>
              ))}
              {extra > 0 && (
                <div className="flex items-center gap-1.25 h-6.5 px-2.5 bg-white/5 border border-stroke rounded-full text-[11.5px] text-ink-dim whitespace-nowrap">
                  {t('servers.modpack.moreMod', { n: extra })}
                </div>
              )}
            </div>
          )}
        </div>

        {}
        <div className="flex flex-col gap-2 p-[0_24px_22px] bg-canvas">
          <button
            className="flex items-center justify-center h-12 border-none rounded-xl bg-frost text-canvas font-bold cursor-pointer transition-all hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_4px_20px_rgba(255,255,255,0.05)]"
            disabled={busy}
            onClick={onInstall}
          >
            <Play size={14} style={{ marginRight: 6 }} />
            {busy ? t('servers.modpack.starting') : t('servers.modpack.installStart')}
          </button>
          <button
            className="h-9.5 border border-stroke rounded-lg bg-transparent text-ink-dim text-[12.5px] font-medium cursor-pointer transition-colors hover:bg-hover hover:text-ink disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={busy}
            onClick={onSkip}
          >
            {t('servers.modpack.skipMods')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ServerLobby({ server, launchState, onPlay, onShowModpack, onClose }) {
  const t = useT();
  const busy = launchState === 'installing' || launchState === 'launching';
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(server.public_host).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const players = (server.players || []);
  const mods = (server.required_mods || []);

  return (
    <motion.div
      className="fixed inset-0 z-[500] bg-black/72 backdrop-blur-[8px] flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-[560px] max-w-full max-h-[88vh] bg-elevated border border-stroke-strong rounded-2xl flex flex-col overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.75)]"
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
      >
        {}
        <div className="relative h-[130px] flex-shrink-0 overflow-hidden rounded-t-2xl">
          <div className="absolute inset-[-10px] bg-[url('./blbackground.png')] bg-center bg-cover bg-no-repeat filter blur-[10px] brightness-[0.35] saturate-[1.1] scale-[1.04]" />
          <div className="relative p-[20px_22px] flex flex-col justify-end h-full">
            <h2 className="text-[20px] font-extrabold text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.6)] m-0">{server.display_name || server.subdomain}</h2>
            {server.engine && (
              <span className="inline-flex items-center text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-silver mt-1 w-fit">
                {ENGINE_LABELS[server.engine] || server.engine}
                {server.mc_version ? ` · ${server.mc_version}` : ''}
              </span>
            )}
          </div>
        </div>

        {}
        <div className="flex-1 overflow-y-auto p-[18px_22px] flex flex-col gap-4 bg-canvas">
          {}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white/3 border border-stroke rounded-xl p-[12px_14px] flex flex-col gap-0.75">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Circle size={9} className="text-online fill-online" stroke="none" />{t('servers.lobby.lastActivity')}
              </div>
              <div className="text-[15px] font-bold text-online">{t('servers.lobby.active')}</div>
              <div className="text-[11px] text-ink-dim">{sinceLabel(server.last_dialed_at)}</div>
            </div>
            <div className="bg-white/3 border border-stroke rounded-xl p-[12px_14px] flex flex-col gap-0.75">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Clock size={9} />{t('servers.lobby.uptime')}
              </div>
              <div className="text-[15px] font-bold text-ink">{uptimeLabel(server.created_at)}</div>
              <div className="text-[11px] text-ink-dim">{t('servers.lobby.serverStarted')}</div>
            </div>
            <div className="bg-white/3 border border-stroke rounded-xl p-[12px_14px] flex flex-col gap-0.75">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Globe size={9} />{t('servers.lobby.address')}
              </div>
              <div className="text-[12px] font-mono font-bold text-ink whitespace-nowrap overflow-hidden text-ellipsis">
                {server.public_host}
              </div>
              <div className="text-[11px] text-ink-dim">{t('servers.lobby.publicAddress')}</div>
            </div>
            <div className="bg-white/3 border border-stroke rounded-xl p-[12px_14px] flex flex-col gap-0.75">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Server size={9} />{t('servers.lobby.engine')}
              </div>
              <div className="text-[13px] font-bold text-ink">
                {ENGINE_LABELS[server.engine] || server.engine || '—'}
              </div>
              <div className="text-[11px] text-ink-dim">MC {server.mc_version || '—'}</div>
            </div>
          </div>

          {}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim mb-1.5">{t('servers.lobby.owner')}</div>
            <div className="flex items-center gap-2.5 p-[10px_12px] bg-white/3 border border-stroke rounded-xl">
              <OwnerAvatar
                src={server.owner?.avatar_url}
                name={server.owner?.display_name}
                className="w-9 h-9 rounded-full object-cover"
              />
              <div>
                <div className="text-[13px] font-bold text-ink">{server.owner?.display_name || '?'}</div>
                <div className="text-[11px] text-ink-dim">
                  {server.owner?.username ? `@${server.owner.username}` : t('servers.lobby.ownerFallback')}
                </div>
              </div>
            </div>
          </div>

          {}
          {players.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim mb-1.5" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Users size={10} />{t('servers.lobby.onlinePlayers', { n: players.length })}
              </div>
              <div className="flex flex-col gap-1.5">
                {players.map((p, i) => (
                  <div key={i} className="flex items-center gap-2 p-[6px_10px] bg-white/3 border border-stroke rounded-lg">
                    <div className="w-1.75 h-1.75 rounded-full bg-online shadow-[0_0_6px_var(--color-online)]" />
                    <span className="font-mono text-[12.5px] text-ink">{p}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {}
          {mods.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim mb-1.5" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Package size={10} />{t('servers.lobby.requiredMods', { n: mods.length })}
              </div>
              <div className="flex flex-col gap-1.25">
                {mods.map((m, i) => (
                  <div key={i} className="flex items-center gap-2 p-[5px_10px] bg-white/3 border border-stroke rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-silver flex-shrink-0" />
                    <span className="text-[12px] text-ink-mid font-mono whitespace-nowrap overflow-hidden text-ellipsis">{m}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {}
        <div className="flex gap-2 items-center p-[14px_22px] border-t border-stroke flex-shrink-0 bg-surface">
          <button className="h-9.5 px-3 bg-transparent text-ink-dim border border-stroke rounded-lg text-[12.5px] cursor-pointer hover:bg-hover hover:text-ink flex items-center justify-center" onClick={onClose}>
            <X size={14} className="mr-1 shrink-0" />{t('servers.lobby.close')}
          </button>
          <button className="h-9.5 px-3 bg-transparent text-ink-dim border border-stroke rounded-lg text-[12.5px] cursor-pointer hover:bg-hover hover:text-ink flex items-center justify-center" onClick={handleCopy} aria-label={t('servers.lobby.copyAddress')}>
            {copied
              ? <><Check size={13} className="mr-1 shrink-0" />{t('servers.lobby.copied')}</>
              : <><Copy size={13} className="mr-1 shrink-0" />{t('servers.lobby.copy')}</>}
          </button>
          <button
            className="flex-1 h-9.5 bg-frost text-canvas border-none rounded-lg text-[13.5px] font-bold cursor-pointer transition-colors hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={busy}
            onClick={() => {
              if ((server.required_mods || []).length > 0) {
                onClose();
                onShowModpack(server);
              } else {
                onPlay(server.public_host, server.public_port, [], server.engine, server.mc_version);
                onClose();
              }
            }}
          >
            {busy ? t('servers.lobby.starting') : t('servers.lobby.join')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ServerCard({ server, onOpen }) {
  const t = useT();
  const isFavorite = useServerFavorites(s => s.isFavorite(server.id));
  const toggle     = useServerFavorites(s => s.toggle);

  return (
    <div className="flex flex-col gap-2.5 p-3.5 bg-white/3 border border-stroke rounded-xl transition-all hover:bg-white/5 hover:border-stroke-strong cursor-pointer" onClick={onOpen}>
      <div className="flex items-start justify-between gap-2.5">
        <div>
          <div className="text-[14px] font-bold text-ink">{server.display_name || server.subdomain}</div>
          {server.engine && (
            <div className="text-[11.5px] text-ink-dim">
              {ENGINE_LABELS[server.engine] || server.engine}
              {server.mc_version ? ` · ${server.mc_version}` : ''}
            </div>
          )}
        </div>
        <button
          className={`w-6 h-6 rounded-md border border-stroke bg-transparent text-ink-dim cursor-pointer flex items-center justify-center transition-all hover:bg-white/5 hover:text-ink hover:border-stroke-strong ${isFavorite ? '!text-amber-500 !border-amber-500/30 !bg-amber-500/10' : ''}`}
          aria-label={isFavorite ? t('servers.discover.favRemove') : t('servers.discover.favAdd')}
          onClick={(e) => { e.stopPropagation(); toggle(server.id); }}
        >
          <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-dim">
        <span className="flex items-center gap-1">
          <Circle size={8} className="text-online fill-online" stroke="none" />
          {t('servers.discover.active')} · {sinceLabel(server.last_dialed_at)}
        </span>
        <span className="flex items-center gap-1">
          <Globe size={10} />
          {server.public_host}
        </span>
      </div>

      <div className="flex items-center gap-2.5 mt-1 border-t border-stroke/30 pt-2">
        <OwnerAvatar src={server.owner?.avatar_url} name={server.owner?.display_name} />
        <div>
          <div className="text-[12px] font-semibold text-ink">{server.owner?.display_name || '?'}</div>
          <div className="text-[10.5px] text-ink-dim">{t('servers.discover.serverOwner')}</div>
        </div>
      </div>

      <div className="flex gap-1.5 mt-1">
        <button className="flex-1 h-8 bg-frost text-canvas border-none rounded-md text-[12.5px] font-bold cursor-pointer transition-colors hover:bg-white" onClick={(e) => { e.stopPropagation(); onOpen(); }}>
          {t('servers.discover.enterLobby')}
        </button>
      </div>
    </div>
  );
}

export default function DiscoverPage({ onPlay, launchState }) {
  const t = useT();
  const hydrateFavorites = useServerFavorites(s => s.hydrate);
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [lobby, setLobby] = useState(null);
  const [modpackTarget, setModpackTarget] = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => { hydrateFavorites(); }, [hydrateFavorites]);

  const load = useCallback(async (q = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await discoverServers(q);
      
      const active = Array.isArray(data) ? data.filter(isActive) : [];
      setServers(active);
    } catch (e) {
      setError(e?.response?.data?.detail || e?.message || translate('servers.discover.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(''); }, [load]);

  const searchRef = useRef('');
  useEffect(() => {
    const t = setInterval(() => load(searchRef.current), 30_000);
    return () => clearInterval(t);
  }, [load]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    searchRef.current = val;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => load(val.trim()), 350);
  };

  return (
    <div className="p-6 pb-9 flex flex-col gap-4.5 overflow-y-auto flex-1">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="text-[18px] font-extrabold text-ink tracking-wide">{t('servers.discover.title')}</span>
          <span className="block text-[12.5px] text-ink-dim mt-0.5">{t('servers.discover.subtitle')}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="flex items-center justify-center w-8 h-8 p-0 bg-white/5 border border-stroke rounded-lg text-ink-dim cursor-pointer transition-colors hover:border-stroke-strong hover:text-ink disabled:opacity-40 disabled:cursor-default"
            onClick={() => load(searchRef.current)}
            disabled={loading}
            aria-label={t('servers.discover.refresh')}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </button>
          <div className="relative w-[320px]">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-dim pointer-events-none" />
            <input
              className="w-full h-8 px-8 bg-white/5 border border-stroke rounded-lg text-ink text-[12.5px] outline-none transition-colors focus:border-stroke-focus"
              placeholder={t('servers.discover.search')}
              value={search}
              onChange={handleSearchChange}
            />
          </div>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center p-[42px] text-ink-dim">
          <span className="animate-spin mr-2" />
          {t('servers.discover.loading')}
        </div>
      )}

      {!loading && error && (
        <div className="p-[42px] border border-dashed border-stroke-strong rounded-xl text-center text-ink-dim flex flex-col items-center justify-center" style={{ color: 'rgba(239,68,68,0.75)' }}>
          {error}
          <br />
          <button
            style={{ marginTop: 8, fontSize: 12, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}
            onClick={() => load(search.trim())}
          >
            {t('servers.discover.retry')}
          </button>
        </div>
      )}

      {!loading && !error && servers.length === 0 && (
        <div className="p-[42px] border border-dashed border-stroke-strong rounded-xl text-center text-ink-dim flex flex-col items-center justify-center">
          {search ? t('servers.discover.noMatch') : t('servers.discover.noServers')}
        </div>
      )}

      {!loading && !error && servers.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
          {servers.map((s) => (
            <ServerCard key={s.id} server={s} onOpen={() => setLobby(s)} />
          ))}
        </div>
      )}

      <AnimatePresence>
        {lobby && (
          <ServerLobby
            server={lobby}
            launchState={launchState}
            onPlay={onPlay}
            onShowModpack={(s) => setModpackTarget(s)}
            onClose={() => setLobby(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {modpackTarget && (
          <ModpackModal
            server={modpackTarget}
            launchState={launchState}
            onInstall={() => {
              onPlay(modpackTarget.public_host, modpackTarget.public_port, modpackTarget.required_mods, modpackTarget.engine, modpackTarget.mc_version);
              setModpackTarget(null);
            }}
            onSkip={() => {
              onPlay(modpackTarget.public_host, modpackTarget.public_port, [], modpackTarget.engine, modpackTarget.mc_version);
              setModpackTarget(null);
            }}
            onClose={() => setModpackTarget(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
