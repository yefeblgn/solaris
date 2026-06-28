import { useCallback, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Square, ChevronDown, Check, Terminal, Cpu } from '../../icons/index';
import { useUI } from '../../store/useUI';
import { useAuth } from '../../store/useAuth';
import { useProfiles } from '../../store/useProfiles';
import { BUILTIN_NEWS } from '../../data/news';
import { SERVERS } from '../../data/servers';
import { tap } from '../../lib/motion';

import { useSolarisSettings } from '../../store/useSolarisSettings';
import { isBetaVersion } from '../../data/supportedVersions';
import { getClientBuilds } from '../../lib/api/mods';
import { useT, useLang } from '../../i18n';

function getVersionLabel(mcVersion, loader) {
  if (!mcVersion) return 'Minecraft 1.21.1 — Fabric';
  const lo = (loader || 'fabric').toLowerCase();
  const loaderName = lo === 'vanilla' ? '' : ` — ${lo.charAt(0).toUpperCase() + lo.slice(1)}`;
  return `Minecraft ${mcVersion}${loaderName}`;
}

function getLaunchLabelKey(launchState) {
  switch (launchState) {
    case 'installing': return 'home.launch.installing';
    case 'launching':  return 'home.launch.launching';
    case 'running':    return 'home.launch.running';
    default:           return 'home.launch.play';
  }
}

function Spinner({ className = '' }) {
  return (
    <svg className={`animate-spin h-4 w-4 text-current ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

function Hero({ launchState, onPlay, onStop, onOpenSettings, error }) {
  const t = useT();
  const profiles = useProfiles(s => s.profiles);
  const activeProfileId = useProfiles(s => s.activeProfileId);
  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];
  const user = useAuth(s => s.user);

  const openAfk = () => {
    try { window.electronAPI?.afk?.setPlus(user?.plus_active === true); } catch {  }
    window.electronAPI?.afk?.openWindow();
  };

  const unlockedBetaVersions = useSolarisSettings((s) => s.unlockedBetaVersions);
  const betaKeys = useSolarisSettings((s) => s.betaKeys);
  const isBeta = activeProfile && isBetaVersion(activeProfile.mcVersion);
  const isUnlocked = activeProfile && unlockedBetaVersions.includes(activeProfile.mcVersion);
  const isLocked = isBeta && !isUnlocked;

  const isWorking = launchState === 'installing' || launchState === 'launching';
  const isRunning = launchState === 'running';
  const isIdle    = launchState === 'idle';
  const showStop  = !isIdle;

  const [builds, setBuilds] = useState([]);
  const [selectedBuild, setSelectedBuild] = useState({ channel: 'public', version: '2.0', label: 'Solaris Client 2.0' });
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    window.electronAPI.store.get('solaris.selectedClientBuild')
      .then((val) => {
        if (val) setSelectedBuild(val);
      });
  }, []);

  useEffect(() => {
    if (activeProfile?.mcVersion !== '1.21.1') {
      setBuilds([]);
      return;
    }
    const mc = activeProfile.mcVersion;
    const matchingKey = betaKeys.find((k) => Array.isArray(k.versions) && k.versions.includes(mc));
    const betaKey = matchingKey ? matchingKey.key : undefined;

    getClientBuilds({ mc, betaKey })
      .then((data) => {
        if (data && Array.isArray(data.builds)) {
          const availableBuilds = data.builds.filter(b => b.available);
          setBuilds(availableBuilds);
        }
      })
      .catch((err) => {
        console.error('[Builds] Failed to fetch client builds:', err);
      });
  }, [activeProfile?.mcVersion, betaKeys]);

  useEffect(() => {
    if (builds.length > 0) {
      const exists = builds.some(b => b.channel === selectedBuild.channel && b.version === selectedBuild.version);
      if (!exists) {
        const defaultBuild = builds.find(b => b.channel === 'public') || builds[0];
        handleSelectBuild(defaultBuild);
      }
    }
  }, [builds]);

  const handleSelectBuild = (build) => {
    setSelectedBuild(build);
    setDropdownOpen(false);
    window.electronAPI.store.set('solaris.selectedClientBuild', build).catch(() => {});
  };

  const handleLaunch = useCallback(() => {
    if (!isIdle || isLocked) return;
    onPlay();
  }, [isIdle, isLocked, onPlay]);

  return (
    <div className="relative h-[300px] shrink-0 overflow-hidden rounded-xl">
      {}
      <div
        className="absolute -inset-5 scale-105 bg-cover bg-center"
        style={{ backgroundImage: 'url(./blbackground.png)', filter: 'brightness(0.6) saturate(0.7)' }}
      />
      {}
      <div className="absolute inset-0 bg-gradient-to-b from-canvas/10 via-canvas/20 to-canvas/95" />

      {}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="absolute left-6 top-5 max-w-[70%] rounded-lg border border-danger/35 bg-danger/15 px-3.5 py-2 text-[12px] text-red-300 backdrop-blur-sm"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {}
      <div className="absolute bottom-6 left-6 flex flex-col gap-2.5">
        <span className="text-[11.5px] font-medium tracking-wide text-ink-mid">
          {getVersionLabel(activeProfile?.mcVersion, activeProfile?.loader)}
          {activeProfile?.mcVersion === '1.21.1' && builds.length > 1 && (
            <span className="text-frost"> • {selectedBuild.label}</span>
          )}
        </span>
        <div className="flex items-stretch gap-1.5">
          <div className="relative flex items-stretch gap-px rounded-xl overflow-visible shadow-[0_10px_36px_rgba(255,255,255,0.06)]">
            <motion.button
              onClick={handleLaunch}
              disabled={!isIdle || isLocked}
              whileTap={(isIdle && !isLocked) ? tap : {}}
              className={[
                'flex h-[54px] min-w-[200px] items-center justify-center gap-2.5 px-8 transition-all duration-200',
                builds.length > 1 ? 'rounded-l-xl' : 'rounded-xl',
                'font-display text-[14px] font-bold tracking-[0.14em]',
                isLocked
                  ? 'bg-danger text-canvas shadow-[0_10px_36px_rgba(239,68,68,0.25)] cursor-not-allowed'
                  : isIdle
                    ? 'bg-frost text-canvas hover:bg-white'
                    : isRunning
                      ? 'cursor-default border border-stroke-strong bg-overlay/85 text-ink backdrop-blur-md'
                      : 'cursor-wait border border-stroke-strong bg-overlay/85 text-ink-mid backdrop-blur-md',
              ].join(' ')}
            >
              {isWorking && <Spinner />}
              {isRunning && <span className="h-2 w-2 animate-pulse rounded-full bg-online" />}
              {isLocked ? t('home.launch.locked') : t(getLaunchLabelKey(launchState))}
            </motion.button>

            {builds.length > 1 && (
              <div className="relative flex">
                <motion.button
                  onClick={() => isIdle && setDropdownOpen(!dropdownOpen)}
                  disabled={!isIdle || isLocked}
                  className={[
                    'flex h-[54px] w-[42px] items-center justify-center rounded-r-xl border-l border-canvas/20 transition-all duration-200',
                    isLocked
                      ? 'bg-danger text-canvas cursor-not-allowed'
                      : isIdle
                        ? 'bg-frost text-canvas hover:bg-white'
                        : 'border border-l-0 border-stroke-strong bg-overlay/85 text-ink backdrop-blur-md cursor-default',
                  ].join(' ')}
                >
                  <ChevronDown size={16} className={`transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
                </motion.button>

                {dropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
                    <div className="absolute bottom-[60px] right-0 z-50 min-w-[220px] rounded-xl border border-stroke bg-canvas/95 p-1.5 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150">
                      <div className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider uppercase text-ink-faint border-b border-stroke mb-1">
                        {t('home.versionSelection')}
                      </div>
                      {builds.map((b) => {
                        const isSel = b.channel === selectedBuild.channel && b.version === selectedBuild.version;
                        return (
                          <button
                            key={b.filename}
                            onClick={() => handleSelectBuild(b)}
                            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                              isSel
                                ? 'bg-white/8 text-ink font-semibold'
                                : 'text-ink-mid hover:bg-white/4 hover:text-ink'
                            }`}
                          >
                            <span>{b.label}</span>
                            {isSel && <Check size={14} className="text-frost" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <AnimatePresence>
            {showStop && (
              <motion.button
                onClick={onStop}
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 52 }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.18 }}
                aria-label={t('home.stop')}
                data-tooltip={t('home.stopGame')}
                className="flex items-center justify-center overflow-hidden rounded-xl border border-danger/40 bg-danger/10 text-danger backdrop-blur-md transition-colors hover:bg-danger/25 hover:text-red-300"
              >
                <Square size={15} />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>

      {}
      <button
        onClick={openAfk}
        aria-label={t('layout.afkClient')}
        data-tooltip={t('layout.afkClient')}
        className="absolute bottom-6 flex h-9 w-9 items-center justify-center rounded-lg border border-stroke bg-canvas/40 text-ink-dim backdrop-blur-md transition-colors hover:border-stroke-strong hover:text-ink"
        style={{ right: '104px' }}
      >
        <Cpu size={16} />
      </button>

      {}
      <button
        onClick={() => window.ipcRenderer?.send('terminal:open')}
        aria-label={t('home.liveLog')}
        data-tooltip={t('home.liveLog')}
        className="absolute bottom-6 flex h-9 w-9 items-center justify-center rounded-lg border border-stroke bg-canvas/40 text-ink-dim backdrop-blur-md transition-colors hover:border-stroke-strong hover:text-ink"
        style={{ right: '62px' }}
      >
        <Terminal size={16} />
      </button>

      {}
      <button
        onClick={() => onOpenSettings({ tab: 'game' })}
        aria-label={t('home.gameSettings')}
        data-tooltip={t('home.gameSettings')}
        className="absolute bottom-6 right-6 flex h-9 w-9 items-center justify-center rounded-lg border border-stroke bg-canvas/40 text-ink-dim backdrop-blur-md transition-colors hover:border-stroke-strong hover:text-ink"
      >
        <Settings size={16} />
      </button>
    </div>
  );
}

const colorCache = {};

function getDominantColor(src) {
  return new Promise((resolve) => {
    if (colorCache[src]) {
      resolve(colorCache[src]);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = src;
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 10;
        canvas.height = 10;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('rgba(255, 255, 255, 0.25)');
          return;
        }
        ctx.drawImage(img, 0, 0, 10, 10);
        const data = ctx.getImageData(0, 0, 10, 10).data;
        
        let r = 0, g = 0, b = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha > 120) { 
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
        }
        
        if (count === 0) {
          colorCache[src] = 'rgba(255, 255, 255, 0.25)';
          resolve(colorCache[src]);
          return;
        }
        
        r = Math.round(r / count);
        g = Math.round(g / count);
        b = Math.round(b / count);

        colorCache[src] = `rgba(${r}, ${g}, ${b}, 0.6)`;
        resolve(colorCache[src]);
      } catch (e) {
        colorCache[src] = 'rgba(255, 255, 255, 0.25)';
        resolve(colorCache[src]);
      }
    };
    img.onerror = () => {
      colorCache[src] = 'rgba(255, 255, 255, 0.25)';
      resolve(colorCache[src]);
    };
  });
}

function useDominantColor(src) {
  const [color, setColor] = useState('rgba(255, 255, 255, 0.25)');

  useEffect(() => {
    let active = true;
    getDominantColor(src).then((res) => {
      if (active) setColor(res);
    });
    return () => {
      active = false;
    };
  }, [src]);

  return color;
}

function PartnerServerButton({ s, onJoin, launchState }) {
  const t = useT();
  const idle = launchState === 'idle';
  const color = useDominantColor(s.logo);
  const [hovered, setHovered] = useState(false);

  return (
    <motion.button
      onClick={() => idle && onJoin?.(s.host, s.port)}
      disabled={!idle}
      whileHover={idle ? { y: -4 } : {}}
      whileTap={idle ? { scale: 0.94 } : {}}
      onMouseEnter={() => idle && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={t('home.joinAria', { name: s.name })}
      data-tooltip={t('home.joinTooltip', { name: s.name })}
      className="group relative flex h-12 w-12 items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <img 
        src={s.logo} 
        alt={s.name} 
        className="h-11 w-11 object-contain transition-all duration-300 ease-out"
        draggable={false}
        style={{
          transform: hovered ? 'scale(1.1)' : 'scale(1)',
          filter: hovered 
            ? `drop-shadow(0 4px 8px ${color}) brightness(1.15)` 
            : 'drop-shadow(0 0px 0px rgba(0,0,0,0)) brightness(1)'
        }}
      />
    </motion.button>
  );
}

function PartnerServersStrip({ onJoin, launchState }) {
  const t = useT();
  if (!SERVERS?.length) return null;
  return (
    <div className="flex shrink-0 flex-col gap-2.5 pb-2.5 pt-1.5">
      <span className="font-display text-[13px] font-bold tracking-tight text-ink">{t('home.partnerServers')}</span>
      <div className="flex items-center gap-4">
        {SERVERS.map((s) => (
          <PartnerServerButton
            key={s.id}
            s={s}
            onJoin={onJoin}
            launchState={launchState}
          />
        ))}
      </div>
    </div>
  );
}

function NewsStrip() {
  const t = useT();
  const lang = useLang();
  const setActiveTab = useUI(s => s.setActiveTab);

  const formatDate = (iso) => {
    try { return new Date(iso).toLocaleDateString(lang, { month: 'short', day: 'numeric' }); }
    catch { return iso; }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-[13px] font-semibold tracking-tight text-ink">{t('home.latestNews')}</span>
        <button
          onClick={() => setActiveTab('news')}
          className="text-[12px] font-medium text-ink-dim transition-colors hover:text-ink"
        >
          {t('home.seeAll')}
        </button>
      </div>
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
        {BUILTIN_NEWS.slice(0, 6).map((item) => (
          <motion.button
            key={item.id}
            onClick={() => setActiveTab('news')}
            whileHover={{ y: -3 }}
            transition={{ duration: 0.18 }}
            className="group relative h-[150px] w-[260px] shrink-0 snap-start overflow-hidden rounded-xl border border-stroke text-left transition-colors hover:border-stroke-strong"
          >
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-300 group-hover:scale-105"
              style={item.image
                ? { backgroundImage: `url(${item.image})` }
                : { background: 'linear-gradient(135deg, #1c1c21, #101013)' }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            <div className="absolute inset-0 flex flex-col justify-between p-3">
              <span className="w-fit rounded-full border border-white/15 bg-black/45 px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.08em] text-ink backdrop-blur-sm">
                {item.tag}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="line-clamp-2 text-[12.5px] font-bold leading-snug text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
                  {item.title}
                </span>
                <span className="self-end text-[10px] text-white/60">{formatDate(item.date)}</span>
              </span>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

export default function HomePage({ launchState, serverInfo, installStatus, onPlay, onStop, error, onOpenMods }) {
  const openSettings = useUI(s => s.openSettings);

  return (
    <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden px-5 pb-4">
      <Hero
        launchState={launchState}
        onPlay={onPlay}
        onStop={onStop}
        onOpenSettings={openSettings}
        error={error}
      />
      <PartnerServersStrip onJoin={onPlay} launchState={launchState} />
      <NewsStrip />
    </div>
  );
}
