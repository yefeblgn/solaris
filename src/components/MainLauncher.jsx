import { Component, useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import TopBar from './Layout/TopBar';
import IconSidebar from './Layout/IconSidebar';
import RightSidebar from './RightSidebar/index';
import ChatDock from './Chat/ChatDock';
import ProfilePanel from './Profile/ProfilePanel';
import NicknameModal from './NicknameModal';
import IncomingCallModal from './VoiceCall/IncomingCallModal';
import CallScreen from './VoiceCall/CallScreen';
import VoiceRoomScreen from './VoiceRoom/VoiceRoomScreen';
import BanModal from './Ban/BanModal';
import { useVoiceRoom } from '../store/useVoiceRoom';
import { useVoiceCall } from '../store/useVoiceCall';
import * as presenceApi from '../lib/api/presence';
import { usePresence } from '../store/usePresence';
import { useUI } from '../store/useUI';
import { useGameProfiles } from '../store/useGameProfiles';
import { useProfiles } from '../store/useProfiles';
import { setHeartbeatState, setHeartbeatPayload } from '../lib/ws/socket';
import { MainLauncherHandleContext } from '../hooks/useMainLauncherHandle';
import { pageVariants } from '../lib/motion';
import { useT, t as translate } from '../i18n';

const SERVER_HOST = 'play.example.com';

const RPC_BUTTONS = () => [{ label: translate('home.rpc.discordServer'), url: 'https://discord.gg/yourserver' }];

function getActiveMcVer() {
  const { profiles, activeProfileId } = useProfiles.getState();
  return profiles.find((p) => p.id === activeProfileId)?.mcVersion || '1.21.1';
}

import HomePage    from './Home/HomePage';
import ServersPage from './Servers/ServersPage';
import DiscoverPage from './server/DiscoverPage';
import ModsBrowser from './Mods/ModsBrowser';
import NewsPage    from './News/NewsPage';
import SettingsModal from './Settings/SettingsModal';
import ProfileTab from './Profile/ProfileTab';
import PersonalizationPage from './Personalization/PersonalizationPage';
import QuestsPage from './Quests/QuestsPage';
import AdminPanel from './AdminPanel/AdminPanel';
import CrashModal from './CrashModal';

class TabErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { console.error('[TabError]', err, info?.componentStack); }
  render() {
    if (this.state.err) return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-ink-dim">
        <span className="text-3xl">⚠</span>
        <span className="text-sm">{translate('home.somethingWrong')}</span>
        <button
          onClick={() => this.setState({ err: null })}
          className="mt-1 rounded-lg border border-stroke-strong bg-hover px-4.5 py-1.5 text-[13px] text-ink-mid transition-colors hover:bg-press hover:text-ink"
        >
          {translate('common.retry')}
        </button>
      </div>
    );
    return this.props.children;
  }
}

function Page({ children }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <TabErrorBoundary>{children}</TabErrorBoundary>
    </motion.div>
  );
}

const BB_MOTION = {
  initial:    { height: 0, opacity: 0 },
  animate:    { height: 'auto', opacity: 1 },
  exit:       { height: 0, opacity: 0 },
  transition: { duration: 0.2, ease: 'easeInOut' },
};

function ProgressTrack({ pct, message, right }) {
  return (
    <motion.div
      className="shrink-0 overflow-hidden border-t border-stroke bg-surface/95 px-5 pb-2 pt-1.5 backdrop-blur-md"
      {...BB_MOTION}
    >
      <div className="mb-1.5 h-0.5 w-full overflow-hidden rounded-full bg-white/5">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-silver to-frost"
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </div>
      <div className="flex items-center justify-between">
        <span className="max-w-[70%] truncate text-[11px] text-ink-dim">{message}</span>
        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink-mid">{right}</span>
      </div>
    </motion.div>
  );
}

function BottomBar({ progress, contentProgress }) {
  const t = useT();
  if (contentProgress?.active) {
    const pct = Math.max(0, Math.min(100, contentProgress.filePercent || 0));
    return (
      <ProgressTrack
        pct={pct}
        message={contentProgress.message || t('home.downloadingItem', { name: contentProgress.title || '...' })}
        right={`${Math.round(pct)}%`}
      />
    );
  }
  if (!progress) return null;
  const pct = Math.max(0, Math.min(100, progress.percent || 0));
  const isFile = progress.step === 'mods' && progress.filename;
  return (
    <ProgressTrack
      pct={pct}
      message={isFile ? t('home.downloadingItem', { name: progress.filename }) : (progress.message || '')}
      right={isFile && progress.current && progress.total
        ? t('home.modsCount', { current: progress.current, total: progress.total })
        : `${Math.round(pct)}%`}
    />
  );
}

const BG_GRADIENT = 'radial-gradient(ellipse 80% 50% at 30% 110%, rgba(255,255,255,0.035) 0%, transparent 60%)';

export default function MainLauncher({ user, onLogout, pendingJoin, onPendingJoinConsumed }) {
  const t               = useT();
  const activeTab       = useUI(s => s.activeTab);
  const settingsOpen    = useUI(s => s.settingsOpen);
  const closeSettings   = useUI(s => s.closeSettings);
  const rpcDetails      = useUI(s => s.rpcDetails);
  const personalizationTab = useUI(s => s.personalizationTab);
  const callState       = useVoiceCall((s) => s.callState);
  const activeVoiceRoom = useVoiceRoom((s) => s.activeRoomId);
  const presenceByUser  = usePresence(s => s.presenceByUser);
  const myPresence      = user ? presenceByUser[user.id] : null;

  const setActiveTab = useUI(s => s.setActiveTab);
  useEffect(() => {
    if (user?.is_banned && (activeTab === 'servers' || activeTab === 'discover')) {
      setActiveTab('home');
    }
  }, [user?.is_banned, activeTab]);

  const [showNickModal, setShowNickModal] = useState(false);
  const [nickname,      setNickname]      = useState('');
  const [installStatus, setInstallStatus] = useState(null);
  const [launchState,   setLaunchState]   = useState('idle');
  const [progress,      setProgress]      = useState(null);
  const [error,         setError]         = useState('');
  const [crashInfo,     setCrashInfo]     = useState(null);
  const [serverInfo,    setServerInfo]    = useState(null);
  const [contentProgress, setContentProgress] = useState(null);
  const [modsInitialType, setModsInitialType] = useState('mod');

  const unsubProg    = useRef(null);
  const unsubClose   = useRef(null);
  const unsubModProg = useRef(null);
  const pingTimer    = useRef(null);
  const gameStartRef    = useRef(null);   
  const currentServerRef = useRef(null);  
  const pendingJoinRef  = useRef(null);   
  const launchCancelRef = useRef(false);  
  const nicknameRef     = useRef('');     
  const { onPresenceUpdate } = usePresence.getState();
  const hydrateGameProfiles   = useGameProfiles((s) => s.hydrate);
  const hydrateLauncherProfiles = useProfiles((s) => s.hydrate);
  const pushRecentServer      = useGameProfiles((s) => s.pushRecentServer);
  const activeNickname        = useGameProfiles((s) => s.activeNickname);
  const hydrated              = useGameProfiles((s) => s.hydrated);
  const ensurePremiumProfile  = useGameProfiles((s) => s.ensurePremiumProfile);

  useEffect(() => {
    hydrateGameProfiles();
    hydrateLauncherProfiles();
  }, [hydrateGameProfiles, hydrateLauncherProfiles]);
  
  useEffect(() => { if (activeNickname) setNickname(activeNickname); }, [activeNickname]);
  
  useEffect(() => {
    if (hydrated && user?.is_premium && user.minecraft_username) {
      ensurePremiumProfile(user.minecraft_username, user.minecraft_uuid);
    }
  }, [hydrated, user?.is_premium, user?.minecraft_username, ensurePremiumProfile]);
  useEffect(() => { nicknameRef.current = nickname; }, [nickname]);

  useEffect(() => {
    (async () => {
      const [nick, status] = await Promise.all([
        window.electronAPI.store.get('minecraft.nickname'),
        window.electronAPI.launcher.getStatus(),
      ]);
      if (nick) setNickname(nick);
      setInstallStatus(status);
    })();

    unsubProg.current = window.electronAPI.launcher.onProgress((data) => {
      setProgress(data);
      if (data.step === 'running') {
        setLaunchState('running');
        useUI.getState().setGameRunning(true);
        gameStartRef.current = Math.floor(Date.now() / 1000);
        setHeartbeatState('in_game');
        const mcVer = getActiveMcVer();
        window.electronAPI.store.get('solaris.selectedClientBuild')
          .then((selectedBuild) => {
            const build = selectedBuild || { channel: 'public', version: '2.0', label: 'Solaris Client 2.0' };
            const displayVer = `${build.label} - ${mcVer}`;
            setHeartbeatPayload({ server: currentServerRef.current || null, mc_version: displayVer, mc_name: nicknameRef.current || null });
            presenceApi.setMyPresence('in_game', { mc_version: displayVer }).catch(() => {});
            onPresenceUpdate({ user_id: user?.id, state: 'in_game', mc_version: displayVer, at: new Date().toISOString() });
          })
          .catch(() => {
            setHeartbeatPayload({ server: currentServerRef.current || null, mc_version: mcVer, mc_name: nicknameRef.current || null });
            presenceApi.setMyPresence('in_game', { mc_version: mcVer }).catch(() => {});
            onPresenceUpdate({ user_id: user?.id, state: 'in_game', mc_version: mcVer, at: new Date().toISOString() });
          });
        setTimeout(() => setProgress(null), 3000);
      } else if (data.step === 'launch') {
        setLaunchState('launching');
      }
    });

    unsubClose.current = window.electronAPI.launcher.onGameClose((res) => {
      setLaunchState('idle');
      useUI.getState().setGameRunning(false);
      setProgress(null);
      setHeartbeatState('online');
      setHeartbeatPayload({});
      presenceApi.setMyPresence('online').catch(() => {});
      onPresenceUpdate({ user_id: user?.id, state: 'online', at: new Date().toISOString() });
      const nick = nicknameRef.current;
      window.electronAPI.rpc?.setActivity?.({
        details: translate('home.rpc.inLauncher'),
        state: translate('home.rpc.onHome'),
        largeImageKey: 'solarislogo',
        largeImageText: 'Solaris Launcher',
        ...(nick ? { smallImageKey: `https://mc-heads.net/avatar/${nick}/32`, smallImageText: nick } : {}),
        buttons: RPC_BUTTONS(),
      });

      if (res && res.exitCode !== 0 && res.crash) {
        setCrashInfo(res.crash);
      }
    });

    unsubModProg.current = window.electronAPI.modrinth?.onProgress?.((data) => {
      if (data.step === 'done') {
        setContentProgress({ ...data, active: true });
        setTimeout(() => setContentProgress(null), 1200);
      } else {
        setContentProgress({ ...data, active: true });
      }
    });

    const ping = async () => {
      try { setServerInfo(await window.electronAPI.server.ping()); }
      catch { setServerInfo({ online: false }); }
    };
    ping();
    pingTimer.current = setInterval(ping, 60_000);

    presenceApi.setMyPresence('online').catch(() => {});
    onPresenceUpdate({ user_id: user?.id, state: 'online', at: new Date().toISOString() });

    return () => {
      unsubProg.current?.();
      unsubClose.current?.();
      unsubModProg.current?.();
      clearInterval(pingTimer.current);
      presenceApi.setMyPresence('offline').catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (launchState !== 'idle') return;

    const skinUrl = nickname ? `https://mc-heads.net/avatar/${nickname}/32` : null;
    const smallImg = skinUrl ? { smallImageKey: skinUrl, smallImageText: nickname } : {};

    const SOURCE_LABEL = { modrinth: 'Modrinth', curseforge: 'CurseForge' };
    const TYPE_LABEL   = { mod: t('home.rpc.type.mod'), resourcepack: t('home.rpc.type.resourcepack'), shader: t('home.rpc.type.shader'), favorites: t('home.rpc.type.favorites') };
    const TAB_LABEL    = { console: t('home.rpc.tab.console'), players: t('home.rpc.tab.players'), mods: t('home.rpc.tab.mods'), settings: t('home.rpc.tab.settings') };

    let activity;
    if (activeTab === 'mods') {
      const src  = SOURCE_LABEL[rpcDetails.source] || 'Modrinth';
      const typ  = TYPE_LABEL[rpcDetails.type]     || t('home.rpc.type.mod');
      activity = { details: t('home.rpc.inspecting', { src }), state: typ };
    } else if (activeTab === 'servers') {
      const name = rpcDetails.serverName;
      const tabL = TAB_LABEL[rpcDetails.serverTab] || t('home.rpc.tab.console');
      activity = name
        ? { details: name, state: tabL }
        : { details: t('home.rpc.inLauncher'), state: t('home.rpc.localServers') };
    } else if (activeTab === 'profiles') {
      const prof = rpcDetails.profileName;
      activity = {
        details: t('home.rpc.viewingProfiles'),
        state: prof ? prof : t('home.rpc.profileSelection'),
      };
    } else if (activeTab === 'personalization') {
      const PERSONALIZATION_LABEL = { skin: t('home.rpc.pers.skin'), wardrobe: t('home.rpc.pers.wardrobe'), store: t('home.rpc.pers.store') };
      activity = {
        details: t('home.rpc.browsingCosmetics'),
        state: PERSONALIZATION_LABEL[personalizationTab] || t('home.rpc.cosmetics'),
      };
    } else if (activeTab === 'quests') {
      activity = { details: t('home.rpc.viewingQuests'), state: t('home.rpc.questsState') };
    } else {
      const STATIC = {
        home:     { details: t('home.rpc.inLauncher'), state: t('home.rpc.onHome') },
        discover: { details: t('home.rpc.inLauncher'), state: t('home.rpc.discovering') },
        news:     { details: t('home.rpc.inLauncher'), state: t('home.rpc.viewingNews') },
      };
      activity = STATIC[activeTab] || { details: t('home.rpc.inLauncher'), state: t('home.rpc.onHome') };
    }

    window.electronAPI.rpc?.setActivity?.({
      ...activity,
      largeImageKey: 'solarislogo',
      largeImageText: 'Solaris Launcher',
      ...smallImg,
      buttons: RPC_BUTTONS(),
    });
  }, [activeTab, launchState, rpcDetails, nickname, personalizationTab, t]);

  useEffect(() => {
    const offNav = window.electronAPI.app?.onTrayNavigate?.((tab) => {
      useUI.getState().setActiveTab(tab);
    });
    const offSet = window.electronAPI.app?.onTrayOpenSettings?.(() => {
      useUI.getState().openSettings();
    });
    return () => { offNav?.(); offSet?.(); };
  }, []);

  useEffect(() => {
    const off = window.electronAPI?.notify?.onChatClick?.((peerId) => {
      if (peerId) useUI.getState().openChatPane(peerId);
    });
    return () => off?.();
  }, []);

  useEffect(() => {
    const off = window.electronAPI.rpc?.onJoinGame?.((data) => {
      handlePlayRef.current(data.host, data.port);
    });
    return () => off?.();
  }, []);

  useEffect(() => {
    if (!pendingJoin) return;
    onPendingJoinConsumed?.();
    handlePlayRef.current(pendingJoin.host, pendingJoin.port);
  }, [pendingJoin]);

  const handleStop = useCallback(async () => {
    launchCancelRef.current = true;
    await window.electronAPI.launcher.kill?.();
    await window.electronAPI.launcher.cancelLaunch?.();
    setLaunchState('idle');
    setProgress(null);
    setError('');
  }, []);

  const handlePlay = useCallback(async (serverHost, serverPort, requiredMods, serverEngine, serverMcVersion) => {
    if (launchState !== 'idle') return;
    launchCancelRef.current = false;
    setError('');
    const nick = nickname || await window.electronAPI.store.get('minecraft.nickname');
    if (!nick) {
      if (serverHost) pendingJoinRef.current = { host: serverHost, port: serverPort || 25565, mods: requiredMods, engine: serverEngine, mcVersion: serverMcVersion };
      setShowNickModal(true);
      return;
    }
    pendingJoinRef.current = null;
    currentServerRef.current = serverHost || null;
    setLaunchState(installStatus?.installed ? 'launching' : 'installing');
    setProgress({ step: 'start', message: translate('home.preparing'), percent: 0 });

    const modList = Array.isArray(requiredMods) ? requiredMods : [];
    let serverProfileId = null;
    if (serverHost && (modList.length > 0 || serverMcVersion)) {
      serverProfileId = `srv_${(serverHost + ':' + (serverPort || 25565)).replace(/[^a-z0-9]/gi, '_').toLowerCase()}`;
      if (modList.length > 0) {
        setProgress({ step: 'mods', message: translate('home.preparingServerMods', { count: modList.length }), percent: 18 });
      }
      try {
        const srvInfo = serverEngine
          ? { engine: serverEngine, mcVersion: serverMcVersion }
          : serverMcVersion ? { mcVersion: serverMcVersion } : {};
        await window.electronAPI.profiles?.ensureServerProfile?.(serverProfileId, modList, srvInfo);
      } catch {}
    }

    const profiles = useGameProfiles.getState().profiles;
    const selectedProfile = profiles.find((p) => p.nickname === nick);
    const isPremiumLaunch = Boolean(selectedProfile?.isPremium && user?.is_premium);

    console.log('[MainLauncher] Launching with:', {
      nickname: nick,
      selectedProfile: selectedProfile?.id,
      isPremium: selectedProfile?.isPremium,
      userIsPremium: user?.is_premium,
      allProfiles: profiles.map(p => ({ id: p.id, nickname: p.nickname, isPremium: p.isPremium })),
      willLaunchAsPremium: isPremiumLaunch,
    });

    const selectedBuild = await window.electronAPI.store.get('solaris.selectedClientBuild') || { channel: 'public', version: '2.0', label: 'Solaris Client 2.0' };
    const opts = {
      ...(serverHost ? { serverHost, serverPort: serverPort || 25565, serverProfileId } : {}),
      ...(isPremiumLaunch ? { isPremium: true } : {}),
      clientChannel: selectedBuild.channel,
    };
    if (serverHost) {
      pushRecentServer({ host: serverHost, port: serverPort || 25565 });
    }
    const result = await window.electronAPI.launcher.launch(nick, opts);
    if (launchCancelRef.current) return; 
    if (!result.success) {
      setLaunchState('idle');
      setProgress(null);
      if (result.error === 'CANCELLED') return;
      const MSGS = {
        JAVA_NOT_FOUND:       translate('home.err.javaNotFound'),
        JAVA_DOWNLOAD_FAILED: translate('home.err.javaDownloadFailed', { message: result.message }),
        INSTALL_ERROR:        translate('home.err.installError', { message: result.message }),
        LAUNCH_ERROR:         translate('home.err.launchError', { message: result.message }),
      };
      setError(MSGS[result.error] || result.message || translate('home.err.unknown'));
    }
  }, [launchState, nickname, installStatus, pushRecentServer]);

  const handlePlayRef = useRef(handlePlay);
  useEffect(() => { handlePlayRef.current = handlePlay; }, [handlePlay]);

  const handleNickSave = useCallback(async (nick) => {
    await window.electronAPI.store.set('minecraft.nickname', nick);
    setNickname(nick);
    setShowNickModal(false);
    const pending = pendingJoinRef.current;
    pendingJoinRef.current = null;
    setTimeout(() => handlePlayRef.current(pending?.host, pending?.port, pending?.mods, pending?.engine, pending?.mcVersion), 100);
  }, []);

  useEffect(() => {
    if (!user || user.isGuest) return;
    let idleTimer;
    let wasIdle = false;

    const goIdle = () => {
      if (!wasIdle && launchState === 'idle') {
        wasIdle = true;
        presenceApi.setMyPresence('idle').catch(() => {});
        setHeartbeatState('idle');
        onPresenceUpdate({ user_id: user?.id, state: 'idle', at: new Date().toISOString() });
      }
    };

    const resetIdle = () => {
      clearTimeout(idleTimer);
      if (wasIdle && launchState === 'idle') {
        wasIdle = false;
        presenceApi.setMyPresence('online').catch(() => {});
        setHeartbeatState('online');
        onPresenceUpdate({ user_id: user?.id, state: 'online', at: new Date().toISOString() });
      }
      idleTimer = setTimeout(goIdle, 10 * 60 * 1000);
    };

    const events = ['mousemove', 'keydown', 'click'];
    events.forEach(e => window.addEventListener(e, resetIdle, { passive: true }));
    resetIdle();

    return () => {
      clearTimeout(idleTimer);
      events.forEach(e => window.removeEventListener(e, resetIdle));
    };
  }, [user?.id, launchState]);

  const handleOpenModsWithType = useCallback((type) => {
    setModsInitialType(type);
    useUI.getState().setActiveTab('mods');
  }, []);

  const showProgress = contentProgress?.active || (progress && (launchState === 'installing' || launchState === 'launching'));

  return (
    <MainLauncherHandleContext.Provider value={{ handlePlayRef, launchState }}>
    <div
      className="relative flex h-full w-full flex-col overflow-hidden rounded-[10px] bg-canvas font-sans shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_24px_80px_rgba(0,0,0,0.78)]"
      style={{ '--progress-h': showProgress ? '52px' : '0px' }}
    >
      {}
      <div className="pointer-events-none absolute inset-0 z-0" style={{ backgroundImage: BG_GRADIENT }} />

      <TopBar user={user} onLogout={onLogout} />

      <div className="relative z-[1] flex min-h-0 flex-1 overflow-hidden">
        <IconSidebar />

        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
            {activeTab === 'home' && (
              <Page key="home">
                <HomePage
                  launchState={launchState}
                  progress={progress}
                  serverInfo={serverInfo}
                  installStatus={installStatus}
                  onPlay={handlePlay}
                  onStop={handleStop}
                  error={error}
                  onOpenMods={handleOpenModsWithType}
                />
              </Page>
            )}
            {activeTab === 'servers' && (
              <Page key="servers">
                <ServersPage onPlay={handlePlay} launchState={launchState} serverInfo={serverInfo} />
              </Page>
            )}
            {activeTab === 'discover' && (
              <Page key="discover">
                <DiscoverPage onPlay={handlePlay} launchState={launchState} />
              </Page>
            )}
            {activeTab === 'mods' && (
              <Page key="mods">
                <ModsBrowser initialType={modsInitialType} onProgressChange={setContentProgress} />
              </Page>
            )}
            {activeTab === 'news' && (
              <Page key="news"><NewsPage /></Page>
            )}
            {activeTab === 'profiles' && (
              <Page key="profiles"><ProfileTab /></Page>
            )}
            {activeTab === 'quests' && (
              <Page key="quests"><QuestsPage /></Page>
            )}
            {activeTab === 'personalization' && (
              <Page key="personalization"><PersonalizationPage /></Page>
            )}
        </div>

        <RightSidebar />
      </div>

      {}
      <ChatDock />
      <ProfilePanel />

      {}
      <AnimatePresence>
        {showProgress && (
          <BottomBar key="bb" progress={progress} contentProgress={contentProgress} />
        )}
      </AnimatePresence>

      {}
      <AnimatePresence>
        {settingsOpen && <SettingsModal onClose={closeSettings} />}
      </AnimatePresence>

      {}
      <AnimatePresence>
        <AdminPanel />
      </AnimatePresence>

      {}
      <AnimatePresence>
        {showNickModal && (
          <NicknameModal
            currentNick={nickname}
            onSave={handleNickSave}
            onClose={() => setShowNickModal(false)}
          />
        )}
      </AnimatePresence>

      {}
      {user?.is_banned && <BanModal user={user} />}

      {}
      <IncomingCallModal />
      <CallScreen />

      {}
      <VoiceRoomScreen />

      {}
      <AnimatePresence>
        {crashInfo && (
          <CrashModal
            crash={crashInfo}
            nickname={nickname}
            onClose={() => setCrashInfo(null)}
          />
        )}
      </AnimatePresence>

    </div>
    </MainLauncherHandleContext.Provider>
  );
}
