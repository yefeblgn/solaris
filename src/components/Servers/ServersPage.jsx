import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SERVERS } from '../../data/servers';
import LocalServersPanel from '../server/LocalServersPanel';
import { springSmooth } from '../../lib/motion';
import { useT } from '../../i18n';

function usePingedServers() {
  const [pingMap, setPingMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [sortedServers, setSortedServers] = useState(SERVERS);

  useEffect(() => {
    let active = true;
    const pingAll = async (isFirst = false) => {
      if (isFirst && active) {
        setLoading(true);
      }
      
      const promises = SERVERS.map(async (srv) => {
        try {
          const host = srv.port && srv.port !== 25565
            ? `${srv.host}:${srv.port}`
            : srv.host;
          const data = await window.electronAPI.server.pingHost(host);
          return { id: srv.id, data };
        } catch {
          return { id: srv.id, data: { online: false } };
        }
      });

      const results = await Promise.all(promises);
      if (!active) return;

      const newPingMap = {};
      results.forEach(res => {
        newPingMap[res.id] = res.data;
      });
      setPingMap(newPingMap);

      const sorted = [...SERVERS].sort((a, b) => {
        const pingA = newPingMap[a.id];
        const pingB = newPingMap[b.id];

        const onlineA = pingA?.online || false;
        const onlineB = pingB?.online || false;

        if (onlineA !== onlineB) {
          return onlineB ? 1 : -1;
        }

        if (onlineA) {
          const playersA = pingA?.players?.online ?? 0;
          const playersB = pingB?.players?.online ?? 0;
          return playersB - playersA;
        }

        return 0;
      });

      setSortedServers(sorted);
      setLoading(false);
    };

    pingAll(true);
    const interval = setInterval(() => pingAll(false), 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return { sortedServers, pingMap, loading };
}

function ServerCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-stroke bg-elevated/40 backdrop-blur-md">
      {}
      <div className="relative h-28 shrink-0 overflow-hidden bg-stroke/20">
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between">
          <div className="h-5 w-16 rounded-full bg-stroke/30 animate-pulse" />
          <div className="h-5 w-20 rounded-full bg-stroke/30 animate-pulse" />
        </div>
      </div>

      {}
      <div className="flex flex-1 flex-col gap-3.5 p-3.5">
        <div className="flex items-center gap-3">
          {}
          <div className="h-[42px] w-[42px] rounded-xl bg-stroke/30 animate-pulse" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {}
            <div className="h-4 w-28 rounded bg-stroke/30 animate-pulse" />
            {}
            <div className="h-3 w-36 rounded bg-stroke/20 animate-pulse" />
          </div>
        </div>

        {}
        <div className="flex flex-col gap-2 pt-1">
          <div className="h-3 w-full rounded bg-stroke/20 animate-pulse" />
          <div className="h-3 w-[92%] rounded bg-stroke/20 animate-pulse" />
          <div className="h-3 w-[75%] rounded bg-stroke/20 animate-pulse" />
        </div>

        {}
        <div className="flex gap-1.5 pt-1">
          <div className="h-5 w-12 rounded-full bg-stroke/20 animate-pulse" />
          <div className="h-5 w-16 rounded-full bg-stroke/20 animate-pulse" />
        </div>

        {}
        <div className="mt-auto flex items-center gap-2 border-t border-stroke pt-3">
          <div className="h-8 w-24 rounded-lg bg-stroke/20 animate-pulse" />
          <div className="h-8 flex-1 rounded-lg bg-stroke/30 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function OnlineBadge({ ping }) {
  const t = useT();
  const online  = ping?.online;
  const players = ping?.players;

  const base = 'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md';
  if (online == null) {
    return (
      <span className={`${base} bg-black/45 text-ink-dim`}>
        <span className="h-1.5 w-1.5 rounded-full bg-ink-dim" />
        {t('servers.page.querying')}
      </span>
    );
  }
  if (!online) {
    return (
      <span className={`${base} bg-black/45 text-danger`}>
        <span className="h-1.5 w-1.5 rounded-full bg-danger" />
        {t('servers.page.offline')}
      </span>
    );
  }
  return (
    <span className={`${base} bg-black/45 text-online`}>
      <span className="h-1.5 w-1.5 rounded-full bg-online" />
      {players?.online ?? 0} / {players?.max ?? 0}
    </span>
  );
}

function ServerLogo({ src, name, size = 44 }) {
  const [err, setErr] = useState(false);
  const initial = (name || '?')[0].toUpperCase();

  if (!src || err) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-overlay text-[16px] font-bold text-ink-dim"
        style={{ width: size, height: size }}
      >
        {initial}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      className="rounded-xl object-cover"
      style={{ width: size, height: size }}
      onError={() => setErr(true)}
    />
  );
}

function ServerCard({ server, ping, onPlay, isWorking, launchState, index }) {
  const t = useT();
  const [bannerErr, setBannerErr] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleWebsite = (e) => {
    e.stopPropagation();
    if (server.website) window.electronAPI?.shell?.openExternal(server.website);
  };

  const handlePlay = (e) => {
    e.stopPropagation();
    if (!isWorking) onPlay(server);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.06 }}
      whileHover={{ y: -3, transition: { duration: 0.18 } }}
      className="flex flex-col overflow-hidden rounded-xl border border-stroke bg-elevated transition-colors hover:border-stroke-strong"
    >
      {}
      <div className="relative h-28 shrink-0 overflow-hidden">
        {server.image && !bannerErr ? (
          <img
            src={server.image}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setBannerErr(true)}
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-overlay to-surface" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-elevated via-transparent to-black/20" />
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold text-ink backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-frost" />
            {t('servers.page.partner')}
          </span>
          <OnlineBadge ping={ping} />
        </div>
      </div>

      {}
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-center gap-3">
          <ServerLogo src={server.logo} name={server.name} size={42} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[14px] font-bold text-ink">{server.name}</span>
            <span className="truncate font-mono text-[11px] text-ink-dim">{server.host}</span>
          </div>
        </div>

        <p
          onClick={() => setExpanded(v => !v)}
          data-tooltip={expanded ? t('servers.page.collapse') : t('servers.page.seeAll')}
          className={`cursor-pointer text-[11.5px] leading-relaxed text-ink-mid ${expanded ? '' : 'line-clamp-3'}`}
        >
          {server.longDescription || server.description}
        </p>

        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full border border-stroke/20 bg-frost-soft/10 px-2 py-0.5 text-[10px] font-bold text-frost uppercase">
            🌐 {server.language === 'tr' ? 'TR' : 'EN'}
          </span>
          {server.tags?.map(tag => (
            <span key={tag} className="rounded-full border border-stroke px-2 py-0.5 text-[10px] font-medium text-ink-dim">
              {tag}
            </span>
          ))}
        </div>

        {}
        <div className="mt-auto flex items-center gap-2 border-t border-stroke pt-3">
          {server.website && (
            <motion.button
              onClick={handleWebsite}
              whileTap={{ scale: 0.97 }}
              data-tooltip={t('servers.page.openWebsite')}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-stroke px-3 text-[11.5px] font-medium text-ink-dim transition-colors hover:border-stroke-strong hover:text-ink"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10"/>
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
              {t('servers.page.website')}
            </motion.button>
          )}
          <motion.button
            onClick={handlePlay}
            disabled={isWorking}
            whileTap={!isWorking ? { scale: 0.97 } : {}}
            className={[
              'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-all',
              isWorking
                ? 'cursor-default bg-frost-soft text-ink-dim'
                : 'border border-frost/20 bg-frost/5 text-frost hover:border-frost hover:bg-frost hover:text-canvas hover:shadow-lg hover:shadow-frost/10',
            ].join(' ')}
          >
            {launchState === 'running' ? (
              <>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-online" />
                {t('servers.page.inGame')}
              </>
            ) : (
              <>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5,3 19,12 5,21" />
                </svg>
                {t('servers.page.join')}
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

function CommunityServers({ onPlay, launchState }) {
  const t = useT();
  const { sortedServers, pingMap, loading } = usePingedServers();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const inputRef = useRef(null);

  const isWorking = ['installing', 'launching', 'running'].includes(launchState);

  const handlePlay = (server) => {
    if (server.password) {
      const entered = window.prompt(t('servers.page.passwordPrompt', { name: server.name }));
      if (!entered || entered !== server.password) {
        if (entered !== null) alert(t('servers.page.wrongPassword'));
        return;
      }
    }
    onPlay(server.host, server.port);
  };

  const allCategories = [...new Set(SERVERS.flatMap(s => s.tags || []))].sort();

  const q = search.toLowerCase();
  const filtered = sortedServers.filter(s => {
    const matchesSearch = !q ||
      s.name.toLowerCase().includes(q) ||
      (s.description || '').toLowerCase().includes(q) ||
      (s.tags || []).some(tag => tag.toLowerCase().includes(q));

    const matchesCategory = selectedCategory === 'all' ||
      (s.tags || []).includes(selectedCategory);

    const matchesLanguage = selectedLanguage === 'all' ||
      s.language === selectedLanguage;

    return matchesSearch && matchesCategory && matchesLanguage;
  });

  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-6">
      {}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 pt-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-[18px] font-bold tracking-tight text-ink">{t('servers.page.partnerServers')}</h2>
          <p className="text-[12px] text-ink-dim">{t('servers.page.partnerSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {}
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="h-[34px] cursor-pointer rounded-lg border border-stroke bg-elevated px-3 text-[12px] font-semibold text-ink-mid outline-none transition-colors hover:border-stroke-strong hover:text-ink focus:border-stroke-focus"
          >
            <option value="all" className="bg-overlay text-ink">{t('servers.page.allCategories')}</option>
            {allCategories.map(cat => (
              <option key={cat} value={cat} className="bg-overlay text-ink">{cat}</option>
            ))}
          </select>

          {}
          <select
            value={selectedLanguage}
            onChange={e => setSelectedLanguage(e.target.value)}
            className="h-[34px] cursor-pointer rounded-lg border border-stroke bg-elevated px-3 text-[12px] font-semibold text-ink-mid outline-none transition-colors hover:border-stroke-strong hover:text-ink focus:border-stroke-focus"
          >
            <option value="all" className="bg-overlay text-ink">{t('servers.page.allLanguages')}</option>
            <option value="tr" className="bg-overlay text-ink">Türkçe (TR)</option>
            <option value="en" className="bg-overlay text-ink">English (EN)</option>
          </select>

          {}
          <div
            className="relative w-48"
            onClick={() => inputRef.current?.focus()}
          >
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
                 width="13" height="13" viewBox="0 0 24 24"
                 fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              ref={inputRef}
              className="w-full rounded-lg border border-stroke bg-elevated py-2 pl-9 pr-8 text-[12.5px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-stroke-focus"
              placeholder={t('servers.page.searchPlaceholder')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <AnimatePresence>
              {search && (
                <motion.button
                  onClick={() => setSearch('')}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.1 }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-ink-dim hover:text-ink"
                >
                  ✕
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {}
      <AnimatePresence mode="popLayout">
        {loading ? (
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-3">
            {SERVERS.map((srv) => (
              <ServerCardSkeleton key={srv.id} />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-3">
            {filtered.map((srv, i) => (
              <ServerCard
                key={srv.id}
                server={srv}
                ping={pingMap[srv.id]}
                onPlay={handlePlay}
                isWorking={isWorking}
                launchState={launchState}
                index={i}
              />
            ))}
          </div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col items-center justify-center gap-3 text-ink-dim"
          >
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" strokeWidth="1.4" className="opacity-30">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <span className="text-[12.5px]">{t('servers.page.noResults')}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ServersPage({ onPlay, launchState, serverInfo }) {
  const t = useT();
  const [tab, setTab] = useState('community');

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-1 px-6 pt-3">
        <button
          onClick={() => setTab('community')}
          className={[
            'relative rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-colors',
            tab === 'community' ? 'text-ink' : 'text-ink-dim hover:text-ink-mid',
          ].join(' ')}
        >
          {tab === 'community' && (
            <motion.span layoutId="srv-tab-pill" transition={springSmooth}
              className="absolute inset-0 rounded-lg bg-frost-soft" />
          )}
          <span className="relative z-10">{t('servers.page.partnerServers')}</span>
        </button>
        <button
          onClick={() => setTab('local')}
          className={[
            'relative rounded-lg px-3.5 py-2 text-[12px] font-semibold transition-colors',
            tab === 'local' ? 'text-ink' : 'text-ink-dim hover:text-ink-mid',
          ].join(' ')}
        >
          {tab === 'local' && (
            <motion.span layoutId="srv-tab-pill" transition={springSmooth}
              className="absolute inset-0 rounded-lg bg-frost-soft" />
          )}
          <span className="relative z-10">{t('servers.page.myLocalServers')}</span>
        </button>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, x: tab === 'community' ? -16 : 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: tab === 'community' ? 16 : -16 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden pt-2"
        >
          {tab === 'community'
            ? <CommunityServers onPlay={onPlay} launchState={launchState} />
            : <LocalServersPanel onPlay={onPlay} launchState={launchState} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
